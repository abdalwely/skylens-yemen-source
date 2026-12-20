"""MongoDB snapshot, legacy export and transactional-style restore with rollback."""
from .common import *
from .storage import upload_backup_cloud
from .validation import validate_backup_payload
from .jobs import report_progress, record_job_metadata


async def _rollback_database_snapshot(snapshot, login_attempts_snapshot):
    """Restore the captured pre-restore MongoDB state and report failed collections."""
    rollback_errors = []
    for collection_name, old_documents in snapshot.items():
        try:
            await db[collection_name].delete_many({})
            if old_documents:
                await db[collection_name].insert_many(old_documents, ordered=True)
        except Exception as rollback_exc:
            rollback_errors.append(collection_name)
            logger.critical("Backup restore rollback failed for %s: %s", collection_name, type(rollback_exc).__name__)
    try:
        await db.login_attempts.delete_many({})
        if login_attempts_snapshot:
            await db.login_attempts.insert_many(login_attempts_snapshot, ordered=True)
    except Exception:
        rollback_errors.append("login_attempts")
    return rollback_errors


async def restore_backup_payload(payload: dict):
    """Restore only after full validation; roll back to the pre-restore snapshot on failure."""
    validated = validate_backup_payload(payload)
    collections_to_restore = [name for name in BACKUP_COLLECTIONS.values() if name != "admin_profiles"]
    snapshot = {}
    for collection_name in collections_to_restore:
        snapshot[collection_name] = await db[collection_name].find({}).to_list(None)
    login_attempts_snapshot = await db.login_attempts.find({}).to_list(None)
    report = {}
    try:
        for collection_index, collection_name in enumerate(collections_to_restore, start=1):
            documents = validated[collection_name]
            await db[collection_name].delete_many({})
            if documents:
                await db[collection_name].insert_many(documents, ordered=True)
            report[collection_name] = len(documents)
            report_progress(85 + int(12 * collection_index / max(1, len(collections_to_restore))), "restoring_database", f"استعادة المجموعة {collection_name} ({collection_index}/{len(collections_to_restore)}).", completed=collection_index, total=len(collections_to_restore))
        await db.login_attempts.delete_many({})
    except asyncio.CancelledError as cancel_exc:
        report_progress(92, "rolling_back", "أُلغيت الاستعادة؛ يجري التراجع عن تغييرات قاعدة البيانات.")
        rollback_errors = await _rollback_database_snapshot(snapshot, login_attempts_snapshot)
        if rollback_errors:
            await record_job_metadata(recovery_checkpoint="rollback_incomplete")
            raise HTTPException(500, "أُلغيت الاستعادة وتعذر إكمال التراجع التلقائي لبعض المجموعات؛ أوقف الكتابة وراجع قاعدة البيانات فوراً") from cancel_exc
        await record_job_metadata(recovery_checkpoint="rollback_completed_after_cancellation")
        raise
    except Exception as exc:
        report_progress(92, "rolling_back", "تعذر إكمال الاستعادة؛ يجري التراجع عن تغييرات قاعدة البيانات.")
        rollback_errors = await _rollback_database_snapshot(snapshot, login_attempts_snapshot)
        if rollback_errors:
            # Persist the recovery checkpoint before surfacing the fatal restore error.
            await record_job_metadata(recovery_checkpoint="rollback_incomplete")
            raise HTTPException(500, "فشلت الاستعادة وتعذر إكمال التراجع التلقائي لبعض المجموعات؛ أوقف الكتابة وراجع قاعدة البيانات فوراً") from exc
        if isinstance(exc, HTTPException):
            raise exc
        raise HTTPException(500, "فشلت الاستعادة؛ تمت إعادة البيانات السابقة تلقائياً") from exc
    return report

async def _collect_database_snapshot():
    data = {}
    for key, collection_name in BACKUP_COLLECTIONS.items():
        data[key] = await db[collection_name].find({}).to_list(None)
    return data

async def create_legacy_json_backup():
    """Create the historical JSON format for explicit compatibility exports."""
    data = await _collect_database_snapshot()
    payload = {"format_version": 2, "created_at": now().isoformat(), "db_name": os.environ.get("DB_NAME", ""), "collections": data}
    canonical = json_util.dumps(payload, ensure_ascii=False, json_options=json_util.CANONICAL_JSON_OPTIONS, sort_keys=True)
    payload["integrity"] = {"algorithm": "sha256", "digest": hashlib.sha256(canonical.encode("utf-8")).hexdigest()}
    filename = f"backup-{now().strftime('%Y%m%d-%H%M%S')}-{uuid4().hex[:8]}.json"
    path = BACKUP_DIR / filename
    path.write_text(json_util.dumps(payload, ensure_ascii=False, json_options=json_util.CANONICAL_JSON_OPTIONS, sort_keys=True), encoding="utf-8")
    storage = "supabase"
    warning = None
    try:
        await upload_backup_cloud(path)
    except Exception as exc:
        if os.environ.get("VERCEL"):
            path.unlink(missing_ok=True)
            raise
        storage = "local"
        warning = "تعذر تأكيد الرفع إلى Supabase؛ حُفظت النسخة محلياً فقط."
        logger.warning("Legacy JSON backup cloud upload failed (%s)", type(exc).__name__)
    result = {"ok": True, "format": "json", "file": filename, "size": path.stat().st_size,
              "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "storage": storage,
              "bucket": BACKUP_BUCKET if storage == "supabase" else None,
              "collections": {key: len(value) for key, value in data.items()}}
    if warning:
        result["warning"] = warning
    return result
