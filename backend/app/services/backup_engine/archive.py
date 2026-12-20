"""Build and publish complete backup archives."""
from .common import *
from .storage import (list_preview_media_objects, download_preview_media, upload_backup_cloud)
from .validation import validate_backup_payload
from ..media_service import collect_public_storage_refs
from .database import _collect_database_snapshot
from .jobs import report_progress, record_job_metadata


async def create_backup_archive(backup_type: str = "manual", reason: str | None = None, restore_target: str | None = None):
    """Create a complete ZIP: Extended JSON, every preview object, manifest and SHA-256.

    Build under .pending so an in-progress cloud upload is never advertised as a
    completed local backup. Only move it into BACKUP_DIR when cloud upload fails.
    """
    if backup_type not in {"manual", "safety"}:
        raise HTTPException(400, "نوع النسخة الاحتياطية غير صالح")
    started_at = time.monotonic()
    report_progress(2, "database_snapshot", "جمع بيانات قاعدة البيانات والإعدادات.")
    data = await _collect_database_snapshot()
    payload_for_validation = {
        "format_version": 1, "created_at": now().isoformat(),
        "db_name": os.environ.get("DB_NAME", ""), "collections": data,
    }
    validate_backup_payload(payload_for_validation)
    database_bytes = json_util.dumps(
        {"format_version": 1, "created_at": now().isoformat(), "db_name": os.environ.get("DB_NAME", ""), "collections": data},
        ensure_ascii=False, json_options=json_util.CANONICAL_JSON_OPTIONS, sort_keys=True,
    ).encode("utf-8")
    report_progress(8, "media_inventory", "حصر ملفات المعاينة الموجودة في Supabase.")
    media_paths = await list_preview_media_objects()
    media_path_set = set(media_paths)
    referenced_media = set()
    for collection_documents in data.values():
        for document in collection_documents:
            referenced_media.update(collect_public_storage_refs(document))
    missing_media = sorted(path for bucket, path in referenced_media if bucket == "skylens-media" and path not in media_path_set)
    if missing_media:
        raise HTTPException(409, "تعذر إنشاء نسخة كاملة: توجد سجلات تشير إلى ملفات معاينة غير موجودة في skylens-media: " + ", ".join(missing_media[:20]))
    if len(media_paths) > 9998:
        raise HTTPException(413, "عدد ملفات المعاينة يتجاوز حد ZIP الآمن البالغ 9998 ملفاً")
    prefix = "safety-backup" if backup_type == "safety" else "backup"
    filename = f"{prefix}-{now().strftime('%Y%m%d-%H%M%S')}-{uuid4().hex[:8]}.zip"
    pending_dir = BACKUP_DIR / ".pending"
    pending_dir.mkdir(parents=True, exist_ok=True)
    path = pending_dir / filename
    # Persist the generated archive name before any long-running media download
    # or cloud upload. If shutdown interrupts this job, its record still points
    # to the exact temporary/cloud object involved.
    await record_job_metadata(file=filename)
    logger.info("Complete backup started: %s; collections=%s; media_objects=%s", filename, sum(len(v) for v in data.values()), len(media_paths))
    checksums = {"database/collections.json": hashlib.sha256(database_bytes).hexdigest()}
    total_media_bytes = 0
    cloud_upload_started = False
    cloud_upload_completed = False
    manifest = {
        "format": "skylens-yemen-backup", "format_version": 1,
        "backup_type": backup_type,
        "backup_reason": (reason or ("pre_restore" if backup_type == "safety" else "manual_request")),
        "restore_target": restore_target if backup_type == "safety" else None,
        "created_at": now().isoformat(), "db_name": os.environ.get("DB_NAME", ""),
        "database_file": "database/collections.json",
        "collections": {key: len(value) for key, value in data.items()},
        "media_bucket": "skylens-media", "media_files": [], "checksums": checksums,
        "database_size_bytes": len(database_bytes), "media_file_count": len(media_paths),
    }
    try:
        with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as archive:
            archive.writestr("database/collections.json", database_bytes)
            for media_index, object_path in enumerate(media_paths, start=1):
                media_bytes = await download_preview_media(object_path)
                ext = Path(object_path).suffix.lower()
                max_file_bytes = 25 * 1024 * 1024 if ext in {".mp4", ".mov", ".webm"} else 8 * 1024 * 1024
                if len(media_bytes) > max_file_bytes or not valid_file_signature(ext, media_bytes):
                    raise HTTPException(400, f"ملف المعاينة غير صالح أو يتجاوز الحد المعتمد: {object_path}")
                total_media_bytes += len(media_bytes)
                if total_media_bytes > 1024 * 1024 * 1024:
                    raise HTTPException(413, "تجاوز حجم ملفات المعاينة حد النسخ الاحتياطي البالغ 1GB")
                archive_name = f"previews/{object_path}"
                archive.writestr(archive_name, media_bytes)
                checksums[archive_name] = hashlib.sha256(media_bytes).hexdigest()
                manifest["media_files"].append({"path": object_path, "archive_path": archive_name, "size": len(media_bytes)})
                report_progress(10 + int(65 * media_index / max(1, len(media_paths))), "downloading_media", f"تنزيل وتجهيز ملفات المعاينة ({media_index}/{len(media_paths)}).", completed=media_index, total=len(media_paths))
            manifest["checksums"] = checksums
            manifest["total_media_bytes"] = total_media_bytes
            manifest["total_uncompressed_bytes"] = len(database_bytes) + total_media_bytes
            manifest["media_file_count"] = len(media_paths)
            manifest["archive_entries"] = 1 + len(media_paths)
            manifest_bytes = json_util.dumps(manifest, ensure_ascii=False, sort_keys=True).encode("utf-8")
            archive.writestr("manifest.json", manifest_bytes)
        if path.stat().st_size > 1024 * 1024 * 1024:
            raise HTTPException(413, "تجاوز حجم ملف النسخة الاحتياطية حد 1GB")
        report_progress(78, "archive_ready", "اكتمل تجهيز ملف ZIP؛ يجري التحقق من مخزن النسخ ورفع الملف.")
        storage = "supabase"
        warning = None
        try:
            cloud_upload_started = True
            await upload_backup_cloud(path)
            cloud_upload_completed = True
            report_progress(96, "cloud_upload", "اكتمل رفع ملف ZIP إلى Supabase.")
            logger.info("Complete backup uploaded to Supabase: %s; size=%s bytes", filename, path.stat().st_size)
        except Exception as exc:
            if os.environ.get("VERCEL"):
                raise
            storage = "local"
            report_progress(96, "local_fallback", "تعذر تأكيد الرفع السحابي؛ تم الاحتفاظ بالنسخة محلياً.")
            warning = "تعذر تأكيد الرفع إلى Supabase؛ حُفظت النسخة محلياً فقط."
            local_path = BACKUP_DIR / filename
            path.replace(local_path)
            path = local_path
            logger.warning("ZIP backup cloud upload failed (%s); retained locally: %s", type(exc).__name__, filename)
        result = {
            "ok": True, "format": "zip", "file": filename, "size": path.stat().st_size,
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "storage": storage,
            "bucket": BACKUP_BUCKET if storage == "supabase" else None,
            "collections": manifest["collections"], "media_files": len(media_paths),
            "media_bytes": total_media_bytes, "manifest": True,
            "duration_seconds": round(time.monotonic() - started_at, 2),
            **({"warning": warning} if warning else {}),
        }
        if storage == "supabase":
            # The verified cloud object is now authoritative; do not leave a second
            # local copy that can be mistaken for an independent backup.
            try:
                path.unlink(missing_ok=True)
            except OSError as cleanup_exc:
                logger.warning("Could not remove temporary local backup %s (%s)", filename, type(cleanup_exc).__name__)
        report_progress(99, "finalizing", "حفظ بيانات النسخة النهائية وتأكيد مكان التخزين.")
        logger.info("Complete backup finished: %s; storage=%s; duration=%.2fs", filename, storage, time.monotonic() - started_at)
        return result
    finally:
        # asyncio.CancelledError derives from BaseException on supported Python
        # versions, so an `except Exception` cleanup misses shutdown cancellation.
        # Only remove files still inside .pending: a local-fallback archive has
        # already been moved to BACKUP_DIR and is an intentional completed backup.
        if path.parent == pending_dir:
            # If cancellation happened during cloud upload, its outcome may be
            # ambiguous (the server could have accepted the object before the
            # client was cancelled). Keep the already-complete ZIP for manual
            # reconciliation instead of risking loss of the only verified copy.
            if cloud_upload_started and not cloud_upload_completed:
                logger.warning(
                    "Retaining completed pending backup %s because cloud upload outcome is unknown",
                    filename,
                )
            else:
                try:
                    path.unlink(missing_ok=True)
                except OSError as cleanup_error:
                    logger.error(
                        "Could not remove incomplete pending backup %s (%s)",
                        filename, type(cleanup_error).__name__,
                    )
