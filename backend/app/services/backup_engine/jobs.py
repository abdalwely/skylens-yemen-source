"""MongoDB-persisted coordinator for backup/restore jobs.

The coordinator is designed for one active FastAPI backend process. MongoDB is
used for durable job history and an atomic global operation lock. It is not a
multi-worker task queue: deploy one backend worker unless a distributed worker
system is introduced.
"""
import asyncio
import contextvars
import time
from uuid import uuid4
from datetime import datetime, timezone
from contextlib import asynccontextmanager, contextmanager

from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from ...core.database import db
from .common import logger

_progress_callback = contextvars.ContextVar("backup_progress_callback", default=None)
_current_job_id = contextvars.ContextVar("backup_current_job_id", default=None)
JOBS = db["backup_jobs"]
LOCKS = db["backup_operation_locks"]
LOCK_ID = "global-backup-operation"
_ACTIVE_STATUSES = {"queued", "running", "rolling_back"}
_accepting_operations = True
_active_tasks: dict[str, asyncio.Task] = {}


def _ensure_accepting_operations():
    if not _accepting_operations:
        raise HTTPException(503, "الخادم يستعد للإغلاق؛ لا يمكن بدء عملية نسخ أو استعادة جديدة الآن")


async def shutdown_job_coordinator(grace_period: float = 20.0):
    """Stop accepting jobs, allow active work to finish, then cancel safely.

    Must run before the MongoDB client is closed. A cancelled restore keeps its
    global recovery lock and is never resumed automatically.
    """
    global _accepting_operations
    _accepting_operations = False
    tasks = [task for task in _active_tasks.values() if not task.done()]
    if not tasks:
        logger.info("Backup job coordinator stopped; no active jobs")
        return

    logger.info("Backup job coordinator waiting for %s active job(s)", len(tasks))
    _, pending = await asyncio.wait(tasks, timeout=max(0.0, float(grace_period)))
    if pending:
        logger.warning("Grace period expired; cancelling %s active backup job(s) before MongoDB shutdown", len(pending))
        for task in pending:
            task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)
    remaining = [task for task in _active_tasks.values() if not task.done()]
    if remaining:
        # Fail closed: do not let application shutdown close MongoDB while a
        # tracked job may still be writing its terminal state.
        logger.critical("%s backup job task(s) remain during shutdown; waiting for terminal handling", len(remaining))
        await asyncio.gather(*remaining, return_exceptions=True)
    logger.info("Backup job coordinator stopped")


def _utc_now():
    return datetime.now(timezone.utc)


def _public_job(job):
    if not job:
        return None
    result = dict(job)
    result.pop("_id", None)
    return result


def report_progress(percent: int, stage: str, message: str, *, completed: int | None = None, total: int | None = None):
    callback = _progress_callback.get()
    if callback:
        callback(percent, stage, message, completed, total)


async def record_job_metadata(**fields):
    """Persist recovery-critical metadata for the currently running job.

    Only an explicit allowlist is accepted so callers cannot overwrite job
    identity, status, lock ownership, or timestamps accidentally.
    """
    job_id = _current_job_id.get()
    if not job_id:
        return False
    allowed = {
        "file", "safety_backup", "safety_backup_storage", "safety_backup_recorded_at",
        "restore_target", "recovery_checkpoint", "media_orphan_candidates",
    }
    update = {key: value for key, value in fields.items() if key in allowed}
    if not update:
        return False
    update["updated_at"] = _utc_now()
    result = await JOBS.update_one({"job_id": job_id}, {"$set": update})
    if result.matched_count != 1:
        raise RuntimeError(f"Could not persist recovery metadata for backup job {job_id}")
    return True


async def initialize_job_store():
    """Create only dedicated indexes and classify pre-restart jobs as interrupted.

    This recovery hook assumes a single backend process. It never retries an
    operation and never touches business collections or backup objects.
    """
    global _accepting_operations
    _accepting_operations = True
    await JOBS.create_index("job_id", unique=True, name="uniq_backup_job_id")
    await JOBS.create_index("created_at", name="idx_backup_jobs_created")
    await JOBS.create_index("status", name="idx_backup_jobs_status")
    stale = await JOBS.update_many(
        {"status": {"$in": list(_ACTIVE_STATUSES)}},
        {"$set": {
            "status": "interrupted",
            "stage": "interrupted_after_restart",
            "message": "توقف الخادم أثناء تنفيذ المهمة. لم تتم إعادة تشغيلها تلقائيًا؛ افحص حالة البيانات قبل أي استعادة جديدة.",
            "error": "انقطع تنفيذ المهمة بسبب إعادة تشغيل الخادم.",
            "finished_at": _utc_now(),
            "updated_at": _utc_now(),
        }},
    )
    await LOCKS.delete_one({"_id": LOCK_ID})
    # An interrupted restore requires an explicit administrator review before
    # any new backup/restore/validation operation is allowed.
    interrupted_restore = await JOBS.find_one(
        {"kind": "restore", "status": {"$in": ["interrupted", "recovery_required"]}, "recovery_acknowledged": {"$ne": True}},
        sort=[("updated_at", -1)],
    )
    if interrupted_restore:
        await LOCKS.insert_one({
            "_id": LOCK_ID,
            "owner": "recovery-required",
            "operation": "restore-recovery",
            "job_id": interrupted_restore["job_id"],
            "acquired_at": _utc_now(),
        })
        logger.critical("Backup operations blocked pending review of interrupted restore job %s", interrupted_restore["job_id"])
    if stale.modified_count:
        logger.warning("Marked %s unfinished backup job(s) as interrupted during startup", stale.modified_count)


async def get_job(job_id: str):
    job = await JOBS.find_one({"job_id": job_id})
    if not job:
        raise HTTPException(404, "مهمة النسخ الاحتياطي غير موجودة")
    return _public_job(job)


async def acknowledge_interrupted_restore(job_id: str):
    job = await JOBS.find_one({"job_id": job_id})
    if not job or job.get("kind") != "restore" or job.get("status") not in {"interrupted", "recovery_required"}:
        raise HTTPException(404, "لا توجد عملية استعادة مقاطعة بهذا المعرّف")
    acknowledgement = await JOBS.update_one(
        {"job_id": job_id, "kind": "restore", "status": {"$in": ["interrupted", "recovery_required"]}},
        {"$set": {
            "recovery_acknowledged": True,
            "recovery_acknowledged_at": _utc_now(),
            "updated_at": _utc_now(),
        }},
    )
    if acknowledgement.matched_count != 1:
        raise HTTPException(409, "تغيرت حالة عملية الاستعادة أثناء تسجيل المراجعة؛ أعد تحميل الحالة قبل المتابعة")
    await LOCKS.delete_one({"_id": LOCK_ID, "owner": "recovery-required", "job_id": job_id})
    return {"ok": True, "message": "تم تسجيل مراجعة حالة الاستعادة المقاطعة. تأكد من سلامة البيانات قبل بدء استعادة أخرى."}


async def recent_jobs(limit: int = 10):
    cursor = JOBS.find({}, {"_id": 0}).sort("created_at", -1).limit(max(1, min(int(limit), 50)))
    return await cursor.to_list(length=max(1, min(int(limit), 50)))


async def active_job():
    lock = await LOCKS.find_one({"_id": LOCK_ID})
    if not lock or not lock.get("job_id"):
        return None
    job = await JOBS.find_one({"job_id": lock["job_id"], "status": {"$in": list(_ACTIVE_STATUSES)}})
    return _public_job(job)


async def _acquire_lock(owner: str, *, operation: str):
    _ensure_accepting_operations()
    try:
        await LOCKS.insert_one({
            "_id": LOCK_ID,
            "owner": owner,
            "operation": operation,
            "acquired_at": _utc_now(),
        })
    except DuplicateKeyError:
        lock = await LOCKS.find_one({"_id": LOCK_ID})
        if lock and lock.get("operation") == "restore-recovery":
            raise HTTPException(409, "توجد استعادة سابقة مقاطعة أو تعذر التراجع عنها؛ راجع حالة البيانات وسجّل إقرار المراجعة قبل أي عملية جديدة")
        current = await active_job()
        label = current.get("kind_label") if current else "عملية نسخ أو استعادة أخرى"
        raise HTTPException(409, f"توجد {label} قيد التنفيذ؛ انتظر اكتمالها قبل بدء عملية أخرى")


async def _release_lock(owner: str):
    await LOCKS.delete_one({"_id": LOCK_ID, "owner": owner})


async def start_job(kind: str, operation, *, metadata: dict | None = None):
    now = _utc_now()
    job_id = uuid4().hex
    kind_labels = {
        "backup": "إنشاء نسخة احتياطية",
        "restore": "استعادة نسخة احتياطية",
        "validate": "التحقق من سلامة نسخة احتياطية",
    }
    job = {
        "job_id": job_id, "kind": kind,
        "kind_label": kind_labels.get(kind, "عملية نسخ احتياطي"),
        "status": "queued", "progress": 0, "stage": "queued",
        "message": "تم تسجيل العملية، وستبدأ خلال لحظات.",
        "completed": 0, "total": None, "result": None, "error": None,
        "created_at": now, "updated_at": now,
        "started_at": None, "finished_at": None, "duration_seconds": None,
    }
    if metadata:
        job.update({key: value for key, value in metadata.items() if key in {"file"}})

    await _acquire_lock(job_id, operation=kind)
    try:
        await JOBS.insert_one(job)
    except Exception:
        await _release_lock(job_id)
        raise

    async def runner():
        started_monotonic = time.monotonic()
        started_at = _utc_now()

        async def persist_progress(percent, stage, message, completed=None, total=None):
            update = {
                "progress": max(0, min(99, int(percent))),
                "stage": stage, "message": message, "updated_at": _utc_now(),
            }
            if completed is not None:
                update["completed"] = int(completed)
            if total is not None:
                update["total"] = int(total)
            await JOBS.update_one({"job_id": job_id}, {"$set": update})

        # Existing progress callbacks are synchronous; persist progress without
        # blocking the callback. The final state is always awaited and durable.
        pending_writes = set()
        loop = asyncio.get_running_loop()
        def schedule_progress(percent, stage, message, completed, total):
            task = loop.create_task(persist_progress(percent, stage, message, completed, total))
            pending_writes.add(task)
            task.add_done_callback(pending_writes.discard)
        def update(percent, stage, message, completed=None, total=None):
            # Progress may be reported by synchronous work running in a worker
            # thread; schedule its MongoDB write safely on the owning event loop.
            loop.call_soon_threadsafe(schedule_progress, percent, stage, message, completed, total)

        token = _progress_callback.set(update)
        job_token = _current_job_id.set(job_id)
        preserve_recovery_lock = False
        try:
            # Include the initial durable transition inside the cancellation
            # handler; shutdown can begin immediately after task scheduling.
            await JOBS.update_one({"job_id": job_id}, {"$set": {
                "status": "running", "started_at": started_at,
                "stage": "starting", "message": "بدأت العملية. يمكنك متابعة تقدمها من هذه الصفحة.",
                "updated_at": started_at,
            }})
            logger.info("Backup job %s started: kind=%s file=%s", job_id, kind, job.get("file", "-"))
            result = await operation()
            await asyncio.sleep(0)  # flush callbacks scheduled from worker threads
            if pending_writes:
                await asyncio.gather(*list(pending_writes), return_exceptions=True)
            finished = _utc_now()
            await JOBS.update_one({"job_id": job_id}, {"$set": {
                "status": "completed", "progress": 100, "stage": "completed",
                "message": "اكتملت العملية بنجاح وتم التحقق من نتيجتها.",
                "result": result, "finished_at": finished, "updated_at": finished,
                "duration_seconds": round(time.monotonic() - started_monotonic, 3),
            }})
            logger.info("Backup job %s completed: kind=%s file=%s duration=%.2fs result_ok=%s",
                        job_id, kind, job.get("file", "-"), time.monotonic() - started_monotonic,
                        result.get("ok") if isinstance(result, dict) else "n/a")
        except asyncio.CancelledError:
            finished = _utc_now()
            # A cancelled restore may have changed some collections or media.
            # Preserve the lock before attempting any fallible MongoDB writes.
            if kind == "restore":
                preserve_recovery_lock = True
            # Stop queued progress writes before persisting the terminal state;
            # otherwise a late progress callback could overwrite its stage.
            for progress_task in list(pending_writes):
                progress_task.cancel()
            if pending_writes:
                await asyncio.gather(*list(pending_writes), return_exceptions=True)
            try:
                await JOBS.update_one({"job_id": job_id}, {"$set": {
                    "status": "interrupted", "stage": "interrupted_during_shutdown",
                    "error": "تم إيقاف الخادم أثناء تنفيذ العملية؛ افحص حالة البيانات قبل إعادة المحاولة.",
                    "message": "توقفت العملية أثناء إغلاق الخادم.", "finished_at": finished,
                    "updated_at": finished, "duration_seconds": round(time.monotonic() - started_monotonic, 3),
                }})
                if kind == "restore":
                    await LOCKS.update_one({"_id": LOCK_ID, "owner": job_id}, {"$set": {"owner": "recovery-required", "operation": "restore-recovery"}})
            except Exception:
                logger.exception("Could not persist interrupted state for backup job %s; retaining operation lock", job_id)
            logger.warning("Backup job %s cancelled: kind=%s file=%s", job_id, kind, job.get("file", "-"))
            raise
        except HTTPException as exc:
            finished = _utc_now()
            recovery_required = kind == "restore" and exc.status_code >= 500 and "تعذر إكمال التراجع" in str(exc.detail)
            # Set this before either database write: if persisting the job or
            # converting the lock fails, finally must never release the lock.
            if recovery_required:
                preserve_recovery_lock = True
            try:
                await JOBS.update_one({"job_id": job_id}, {"$set": {
                    "status": "recovery_required" if recovery_required else "failed",
                    "stage": "recovery_required" if recovery_required else "failed", "error": exc.detail,
                    "message": str(exc.detail), "finished_at": finished, "updated_at": finished,
                    "duration_seconds": round(time.monotonic() - started_monotonic, 3),
                }})
                if recovery_required:
                    await LOCKS.update_one({"_id": LOCK_ID, "owner": job_id}, {"$set": {"owner": "recovery-required", "operation": "restore-recovery"}})
            except Exception:
                if recovery_required:
                    logger.exception("Could not persist recovery-required state for restore job %s; retaining its lock", job_id)
                else:
                    raise
            if recovery_required:
                logger.critical("Restore job %s requires manual recovery; global backup lock retained", job_id)
            logger.warning("Backup job %s failed: kind=%s http_status=%s detail=%s", job_id, kind, exc.status_code, exc.detail)
        except Exception as exc:
            finished = _utc_now()
            # An unexpected exception in a restore has an unknown mutation
            # boundary. Fail closed: require a human review rather than assume
            # that rollback completed.
            recovery_required = kind == "restore"
            if recovery_required:
                preserve_recovery_lock = True
            try:
                await JOBS.update_one({"job_id": job_id}, {"$set": {
                    "status": "recovery_required" if recovery_required else "failed",
                    "stage": "recovery_required" if recovery_required else "failed",
                    "error": "حدث خطأ غير متوقع أثناء الاستعادة؛ أُبقيت العمليات مقفلة حتى مراجعة سلامة البيانات." if recovery_required else "حدث خطأ غير متوقع أثناء تنفيذ العملية؛ راجع سجل الخادم.",
                    "message": "حدث خطأ غير متوقع أثناء الاستعادة؛ أُبقيت العمليات مقفلة حتى مراجعة سلامة البيانات." if recovery_required else "حدث خطأ غير متوقع أثناء تنفيذ العملية؛ راجع سجل الخادم.",
                    "finished_at": finished, "updated_at": finished,
                    "duration_seconds": round(time.monotonic() - started_monotonic, 3),
                }})
                if recovery_required:
                    await LOCKS.update_one({"_id": LOCK_ID, "owner": job_id}, {"$set": {"owner": "recovery-required", "operation": "restore-recovery"}})
            except Exception:
                logger.exception("Could not persist failed state for backup job %s; retaining lock=%s", job_id, recovery_required)
            logger.exception("Backup job %s failed: kind=%s error_type=%s", job_id, kind, type(exc).__name__)
            if recovery_required:
                logger.critical("Unexpected restore failure for job %s; global backup lock retained", job_id)
        finally:
            _progress_callback.reset(token)
            _current_job_id.reset(job_token)
            if preserve_recovery_lock:
                logger.critical("Global backup lock intentionally retained for job %s pending manual recovery", job_id)
            else:
                await _release_lock(job_id)

    task = asyncio.create_task(runner(), name=f"backup-job-{job_id}")
    _active_tasks[job_id] = task
    task.add_done_callback(lambda completed, key=job_id: _active_tasks.pop(key, None))
    return {"job_id": job_id, "status": "queued", "message": job["message"]}


@contextmanager
def suspend_progress():
    """Prevent a nested safety-backup phase from overwriting restore progress."""
    token = _progress_callback.set(None)
    try:
        yield
    finally:
        _progress_callback.reset(token)


@asynccontextmanager
async def legacy_operation_guard():
    """Use the same MongoDB atomic lock for synchronous compatibility routes."""
    owner = f"legacy-{uuid4().hex}"
    await _acquire_lock(owner, operation="legacy")
    try:
        yield
    finally:
        await _release_lock(owner)


async def ensure_no_active_job():
    lock = await LOCKS.find_one({"_id": LOCK_ID})
    if lock:
        raise HTTPException(409, "لا يمكن تنفيذ هذا الإجراء أثناء وجود عملية نسخ أو استعادة قيد التنفيذ")
