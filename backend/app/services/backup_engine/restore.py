"""Restore orchestration with pre-restore safety snapshots and rollback."""
from .common import *
from .storage import (list_preview_media_objects, upload_preview_media, _safe_archive_media_path)
from .validation import validate_backup_payload, validate_zip_archive
from .archive import create_backup_archive
from .database import restore_backup_payload
from .catalog import read_backup_archive_with_source
from .jobs import report_progress, suspend_progress, record_job_metadata
from .fault_injection import inject_restore_fault


async def _rollback_zip_restore(snapshot, login_attempts_snapshot, attempted_media, safety_media_map, database_started):
    """Restore pre-operation database/media state; return rollback errors and orphan candidates."""
    rollback_errors = []
    if database_started:
        for collection_name, old_documents in snapshot.items():
            try:
                await db[collection_name].delete_many({})
                if old_documents:
                    await db[collection_name].insert_many(old_documents, ordered=True)
            except Exception as rollback_exc:
                rollback_errors.append(collection_name)
                logger.critical("ZIP restore rollback failed for %s: %s", collection_name, type(rollback_exc).__name__)
        try:
            await db.login_attempts.delete_many({})
            if login_attempts_snapshot:
                await db.login_attempts.insert_many(login_attempts_snapshot, ordered=True)
        except Exception:
            rollback_errors.append("login_attempts")
    for rollback_index, old_path in enumerate(attempted_media, start=1):
        old_bytes = safety_media_map.get(old_path)
        if old_bytes is None:
            continue
        try:
            inject_restore_fault("media_rollback", target=old_path, index=rollback_index)
            await upload_preview_media(old_path, old_bytes)
        except Exception as media_rollback_exc:
            rollback_errors.append(f"media:{old_path}")
            logger.critical("ZIP media rollback failed for %s (%s)", old_path, type(media_rollback_exc).__name__)
    orphan_candidates = sorted(path for path in attempted_media if path not in safety_media_map)
    if orphan_candidates:
        await record_job_metadata(
            media_orphan_candidates=orphan_candidates,
            recovery_checkpoint="rollback_finished_with_unreferenced_media_candidates",
        )
    return rollback_errors, orphan_candidates


async def restore_zip_backup(content: bytes, restore_target: str | None = None):
    """Restore a validated ZIP while preserving current admins and retaining rollback data."""
    report_progress(3, "validating_archive", "فحص ملف النسخة وبنية ZIP وبصمات SHA-256.")
    manifest, validated, media_files = validate_zip_archive(content)
    # Safety backup must be completed before any database or storage writes.
    report_progress(10, "safety_backup", "إنشاء نسخة أمان من الحالة الحالية قبل أي تغيير. قد تستغرق هذه الخطوة وقتاً.")
    with suspend_progress():
        safety_backup = await create_backup_archive(
            backup_type="safety",
            reason="pre_restore",
            restore_target=restore_target,
        )
    # Persist the recovery point immediately. If the process stops later, the
    # interrupted job still identifies the exact safety archive to inspect.
    await record_job_metadata(
        safety_backup=safety_backup["file"],
        safety_backup_storage=safety_backup["storage"],
        safety_backup_recorded_at=now(),
        restore_target=restore_target,
        recovery_checkpoint="safety_backup_created",
    )
    report_progress(55, "safety_verified", "اكتملت نسخة الأمان؛ يجري تجهيز بيانات التراجع والتحقق منها.")
    safety_content, _ = await read_backup_archive_with_source(safety_backup["file"])
    _, _, safety_media_files = validate_zip_archive(safety_content)
    collections_to_restore = [name for name in BACKUP_COLLECTIONS.values() if name != "admin_profiles"]
    snapshot = {name: await db[name].find({}).to_list(None) for name in collections_to_restore}
    login_attempts_snapshot = await db.login_attempts.find({}).to_list(None)
    restored_media, media_failures, attempted_media = [], [], []
    safety_media_map = dict(safety_media_files)
    database_started = False
    try:
        report_progress(60, "restoring_media", "استعادة ملفات المعاينة والتحقق من كل ملف قبل تغيير قاعدة البيانات.", completed=0, total=len(media_files))
        for media_index, (object_path, media_bytes) in enumerate(media_files, start=1):
            try:
                attempted_media.append(object_path)
                inject_restore_fault("media_upload", target=object_path, index=media_index)
                await upload_preview_media(object_path, media_bytes)
                restored_media.append(object_path)
                report_progress(60 + int(20 * media_index / max(1, len(media_files))), "restoring_media", f"استعادة ملفات المعاينة ({media_index}/{len(media_files)}).", completed=media_index, total=len(media_files))
            except Exception as media_exc:
                media_failures.append(object_path)
                logger.error("Preview media restore failed for %s (%s)", object_path, type(media_exc).__name__)
                raise HTTPException(502, "تعذرت استعادة بعض ملفات المعاينة؛ لم يبدأ استبدال بيانات قاعدة البيانات. الملفات المتأثرة: " + ", ".join(media_failures[:20])) from media_exc
        await record_job_metadata(recovery_checkpoint="media_restore_completed")
        report_progress(82, "restoring_database", "اكتمل تجهيز ملفات المعاينة؛ بدأ الآن تحديث مجموعات قاعدة البيانات.")
        await record_job_metadata(recovery_checkpoint="database_restore_started")
        report = {}
        for collection_index, collection_name in enumerate(collections_to_restore, start=1):
            # Re-check collection payload exists; all document validation already completed.
            docs = validated[collection_name]
            database_started = True
            await db[collection_name].delete_many({})
            inject_restore_fault("db_after_delete", target=collection_name, index=collection_index)
            if docs:
                await db[collection_name].insert_many(docs, ordered=True)
            report[collection_name] = len(docs)
            report_progress(82 + int(15 * collection_index / max(1, len(collections_to_restore))), "restoring_database", f"تحديث بيانات المجموعة {collection_name} ({collection_index}/{len(collections_to_restore)}).", completed=collection_index, total=len(collections_to_restore))
        # Admin profiles are deliberately not replaced. Clear only temporary failed-login counters.
        await db.login_attempts.delete_many({})
    except asyncio.CancelledError as cancel_exc:
        # Cancellation is a BaseException on supported Python versions and must
        # explicitly enter rollback before the job coordinator records interruption.
        report_progress(90, "rolling_back", "أُلغيت الاستعادة؛ يجري إعادة الحالة السابقة قبل إنهاء المهمة.")
        rollback_errors, orphan_candidates = await _rollback_zip_restore(
            snapshot, login_attempts_snapshot, attempted_media, safety_media_map, database_started
        )
        if rollback_errors:
            await record_job_metadata(recovery_checkpoint="rollback_incomplete")
            raise HTTPException(500, "أُلغيت الاستعادة وتعذر إكمال التراجع لبعض مجموعات قاعدة البيانات أو ملفات المعاينة؛ أوقف الكتابة وراجع نسخة الأمان فوراً") from cancel_exc
        await record_job_metadata(recovery_checkpoint="rollback_completed_after_cancellation")
        raise
    except Exception as exc:
        report_progress(90, "rolling_back", "حدث خلل؛ يجري التراجع وإعادة الحالة السابقة من نسخة الأمان.")
        rollback_errors, orphan_candidates = await _rollback_zip_restore(
            snapshot, login_attempts_snapshot, attempted_media, safety_media_map, database_started
        )
        if rollback_errors:
            await record_job_metadata(recovery_checkpoint="rollback_incomplete")
            raise HTTPException(500, "فشلت الاستعادة وتعذر إكمال التراجع لبعض مجموعات قاعدة البيانات أو ملفات المعاينة؛ أوقف الكتابة وراجع نسخة الأمان فوراً") from exc
        await record_job_metadata(recovery_checkpoint="rollback_completed_after_failure")
        if isinstance(exc, HTTPException):
            if orphan_candidates:
                raise HTTPException(exc.status_code, f"{exc.detail} الملفات الجديدة التي قد تحتاج مراجعة يدوية: " + ", ".join(orphan_candidates[:20])) from exc
            raise exc
        detail = "فشلت الاستعادة؛ تمت إعادة بيانات قاعدة البيانات السابقة تلقائياً."
        if orphan_candidates:
            detail += " ملفات معاينة جديدة قد تكون غير مرتبطة بالمحتوى وتحتاج مراجعة يدوية: " + ", ".join(orphan_candidates[:20])
        raise HTTPException(500, detail) from exc
    report_progress(99, "verifying_restore", "اكتملت الاستعادة؛ يجري إنهاء التقرير والتحقق النهائي.")
    return {
        "ok": True, "format": "zip", "report": report,
        "media_restored": len(restored_media), "media_failed": media_failures,
        "admin_profiles_preserved": True, "login_attempts_cleared": True,
        "safety_backup": safety_backup["file"], "safety_backup_storage": safety_backup["storage"],
        "note": "لم تُحذف ملفات المعاينة الموجودة مسبقاً وغير الموجودة في النسخة لتجنب فقدان ملفات قد تكون مرتبطة بمحتوى آخر.",
    }

async def restore_backup_archive(name: str):
    report_progress(2, "loading_backup", "تحميل ملف النسخة الاحتياطية من موقع التخزين المحدد.")
    content, source = await read_backup_archive_with_source(name)
    if name.lower().endswith(".zip"):
        result = await restore_zip_backup(content, restore_target=name)
        result["storage"] = source
        return result
    report_progress(5, "validating_archive", "قراءة نسخة JSON والتحقق من بنيتها قبل الاستعادة.")
    try:
        payload = json_util.loads(content)
    except (ValueError, TypeError, UnicodeDecodeError):
        raise HTTPException(400, "تعذر قراءة ملف النسخة الاحتياطية JSON القديمة")
    validated = validate_backup_payload(payload)
    referenced_media = set()
    for collection_documents in validated.values():
        for document in collection_documents:
            referenced_media.update(collect_public_storage_refs(document))
    if referenced_media:
        current_media_paths = set(await list_preview_media_objects())
        missing_media = sorted(path for bucket, path in referenced_media if bucket == "skylens-media" and path not in current_media_paths)
        if missing_media:
            raise HTTPException(409, "نسخة JSON القديمة تشير إلى ملفات معاينة غير موجودة حالياً؛ أوقفت الاستعادة لتجنب ظهور وسائط مكسورة. استخدم نسخة ZIP كاملة أو استعد الملفات المفقودة أولاً: " + ", ".join(missing_media[:20]))
    report_progress(20, "safety_backup", "إنشاء نسخة أمان من البيانات الحالية قبل استعادة JSON.")
    with suspend_progress():
        safety_backup = await create_backup_archive(
            backup_type="safety",
            reason="pre_restore",
            restore_target=name,
        )
    await record_job_metadata(
        safety_backup=safety_backup["file"],
        safety_backup_storage=safety_backup["storage"],
        safety_backup_recorded_at=now(),
        restore_target=name,
        recovery_checkpoint="safety_backup_created",
    )
    # The shared restore path validates again and deliberately skips admin_profiles.
    report_progress(85, "restoring_database", "نسخة الأمان جاهزة؛ يجري استعادة مجموعات قاعدة البيانات.")
    await record_job_metadata(recovery_checkpoint="database_restore_started")
    report = await restore_backup_payload(payload)
    return {
        "ok": True, "format": "json", "report": report, "storage": source,
        "safety_backup": safety_backup["file"], "safety_backup_storage": safety_backup["storage"],
        "admin_profiles_preserved": True, "login_attempts_cleared": True,
        "warning": "هذه نسخة JSON قديمة ولا تحتوي بالضرورة على ملفات معاينة الوسائط؛ لم تُحذف ملفات التخزين الحالية.",
    }

async def restore_uploaded_backup(filename: str, content: bytes):
    """Restore a backup uploaded directly from the administrator's device."""
    suffix = Path(filename or "").suffix.lower()
    if not content:
        raise HTTPException(400, "ملف النسخة الاحتياطية فارغ")
    if suffix == ".zip":
        result = await restore_zip_backup(content, restore_target="uploaded-from-device")
        result["storage"] = "uploaded"
        result["source"] = "device"
        return result
    if suffix != ".json":
        raise HTTPException(415, "صيغة الملف غير مدعومة؛ اختر ملف ZIP كامل أو JSON قديم")
    report_progress(5, "validating_archive", "قراءة نسخة JSON والتحقق من بنيتها قبل الاستعادة.")
    try:
        payload = json_util.loads(content)
    except (ValueError, TypeError, UnicodeDecodeError):
        raise HTTPException(400, "تعذر قراءة ملف النسخة الاحتياطية JSON")
    validated = validate_backup_payload(payload)
    referenced_media = set()
    for collection_documents in validated.values():
        for document in collection_documents:
            referenced_media.update(collect_public_storage_refs(document))
    if referenced_media:
        current_media_paths = set(await list_preview_media_objects())
        missing_media = sorted(path for bucket, path in referenced_media if bucket == "skylens-media" and path not in current_media_paths)
        if missing_media:
            raise HTTPException(409, "نسخة JSON لا تحتوي ملفات المعاينة المشار إليها؛ استخدم نسخة ZIP كاملة أو استعد الملفات المفقودة أولاً: " + ", ".join(missing_media[:20]))
    report_progress(20, "safety_backup", "إنشاء نسخة أمان من البيانات الحالية قبل استعادة ملف الجهاز.")
    with suspend_progress():
        safety_backup = await create_backup_archive(
            backup_type="safety",
            reason="pre_restore_uploaded_file",
            restore_target="uploaded-from-device",
        )
    await record_job_metadata(
        safety_backup=safety_backup["file"],
        safety_backup_storage=safety_backup["storage"],
        safety_backup_recorded_at=now(),
        restore_target="uploaded-from-device",
        recovery_checkpoint="safety_backup_created",
    )
    report_progress(85, "restoring_database", "نسخة الأمان جاهزة؛ يجري استعادة مجموعات قاعدة البيانات.")
    await record_job_metadata(recovery_checkpoint="database_restore_started")
    report = await restore_backup_payload(payload)
    return {
        "ok": True, "format": "json", "report": report, "storage": "uploaded",
        "source": "device",
        "safety_backup": safety_backup["file"], "safety_backup_storage": safety_backup["storage"],
        "admin_profiles_preserved": True, "login_attempts_cleared": True,
        "warning": "هذه نسخة JSON قديمة ولا تحتوي بالضرورة على ملفات المعاينة؛ لم تُحذف ملفات التخزين الحالية.",
    }
