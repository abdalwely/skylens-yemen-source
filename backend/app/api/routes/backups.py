"""Authenticated backup HTTP endpoints."""
from fastapi import Depends, Response, HTTPException, UploadFile, File
from ...core.application import api_router, logger
from ...core.security import get_super_admin
from ...services.backup_service import (
    create_legacy_json_backup, list_backup_archives, read_backup_archive,
    restore_backup_archive, restore_uploaded_backup, delete_backup_archive, validate_backup_archive,
)

from ...services.backup_engine.jobs import start_job, get_job, active_job, recent_jobs, acknowledge_interrupted_restore, legacy_operation_guard, ensure_no_active_job
from ...services.backup_engine.archive import create_backup_archive

@api_router.post("/admin/backups/jobs/create", status_code=202)
async def start_complete_backup_job(user=Depends(get_super_admin)):
    return await start_job("backup", create_backup_archive)

@api_router.post("/admin/backups/jobs/{name}/restore", status_code=202)
async def start_restore_backup_job(name: str, user=Depends(get_super_admin)):
    return await start_job("restore", lambda: restore_backup_archive(name))

@api_router.post("/admin/backups/jobs/restore-upload", status_code=202)
async def start_uploaded_restore_job(file: UploadFile = File(...), user=Depends(get_super_admin)):
    filename = file.filename or ""
    suffix = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if suffix not in {"zip", "json"}:
        raise HTTPException(415, "اختر ملف ZIP أو JSON احتياطياً")
    max_bytes = 1024 * 1024 * 1024
    try:
        content = await file.read(max_bytes + 1)
        if not content:
            raise HTTPException(400, "ملف النسخة الاحتياطية فارغ")
        if len(content) > max_bytes:
            raise HTTPException(413, "حجم ملف النسخة يتجاوز الحد المسموح (1GB)")
        logger.info("Queued uploaded backup restore: format=%s; size=%s bytes", suffix, len(content))
        return await start_job("restore", lambda: restore_uploaded_backup(filename, content))
    finally:
        await file.close()

@api_router.get("/admin/backups/jobs/active")
async def get_active_backup_job(user=Depends(get_super_admin)):
    return {"job": await active_job()}


@api_router.get("/admin/backups/jobs/recent")
async def get_recent_backup_jobs(user=Depends(get_super_admin)):
    return {"jobs": await recent_jobs(10)}


@api_router.post("/admin/backups/jobs/{job_id}/acknowledge-recovery")
async def acknowledge_backup_recovery(job_id: str, user=Depends(get_super_admin)):
    return await acknowledge_interrupted_restore(job_id)

@api_router.get("/admin/backups/jobs/{job_id}")
async def get_backup_job(job_id: str, user=Depends(get_super_admin)):
    return await get_job(job_id)

@api_router.post("/admin/backups")
async def create_backup(user=Depends(get_super_admin)):
    # Keep the historical endpoint and JSON response contract unchanged.
    async with legacy_operation_guard():
        return await create_legacy_json_backup()

@api_router.post("/admin/backups/complete")
async def create_complete_backup(user=Depends(get_super_admin)):
    try:
        async with legacy_operation_guard():
            return await create_backup_archive()
    except HTTPException as exc:
        logger.warning(
            "Complete backup rejected (HTTP %s): %s",
            exc.status_code,
            exc.detail,
        )
        raise
    except Exception:
        logger.exception("Unexpected complete backup failure")
        raise

@api_router.get("/admin/backups")
async def list_backups(user=Depends(get_super_admin)):
    return await list_backup_archives()

@api_router.get("/admin/backups/{name}/download")
async def download_backup(name: str, user=Depends(get_super_admin)):
    content = await read_backup_archive(name)
    return Response(
        content=content,
        media_type="application/zip" if name.lower().endswith(".zip") else "application/json",
        headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "Cache-Control": "no-store, private",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
        },
    )

@api_router.post("/admin/backups/jobs/{name}/validate", status_code=202)
async def start_validate_backup_job(name: str, user=Depends(get_super_admin)):
    """Run read-only integrity validation as a tracked background job."""
    return await start_job("validate", lambda: validate_backup_archive(name), metadata={"file": name})


@api_router.post("/admin/backups/{name}/validate")
async def validate_backup(name: str, user=Depends(get_super_admin)):
    """Check backup integrity only; this endpoint never restores or writes data."""
    try:
        async with legacy_operation_guard():
            return await validate_backup_archive(name)
    except HTTPException as exc:
        logger.warning(
            "Backup validation rejected for %s (HTTP %s): %s",
            name,
            exc.status_code,
            exc.detail,
        )
        raise
    except Exception:
        logger.exception("Unexpected backup validation failure for %s", name)
        raise

@api_router.post("/admin/backups/{name}/restore")
async def restore_backup(name: str, user=Depends(get_super_admin)):
    try:
        async with legacy_operation_guard():
            return await restore_backup_archive(name)
    except HTTPException as exc:
        # Keep the precise validation/storage reason in the local server log.
        # Never log archive contents, credentials, or document payloads.
        logger.warning(
            "Backup restore rejected for %s (HTTP %s): %s",
            name,
            exc.status_code,
            exc.detail,
        )
        raise
    except Exception:
        logger.exception("Unexpected backup restore failure for %s", name)
        raise


@api_router.post("/admin/backups/restore-upload")
async def restore_uploaded_backup_file(
    file: UploadFile = File(...),
    user=Depends(get_super_admin),
):
    """Restore a validated ZIP/legacy JSON archive uploaded from the admin device."""
    filename = file.filename or ""
    suffix = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if suffix not in {"zip", "json"}:
        raise HTTPException(415, "اختر ملف ZIP أو JSON احتياطياً")
    max_bytes = 1024 * 1024 * 1024
    try:
        content = await file.read(max_bytes + 1)
        if len(content) > max_bytes:
            raise HTTPException(413, "حجم ملف النسخة يتجاوز الحد المسموح (1GB)")
        logger.info("Uploaded backup restore requested: format=%s; size=%s bytes", suffix, len(content))
        async with legacy_operation_guard():
            return await restore_uploaded_backup(filename, content)
    except HTTPException as exc:
        logger.warning("Uploaded backup restore rejected (HTTP %s): %s", exc.status_code, exc.detail)
        raise
    except Exception:
        logger.exception("Unexpected uploaded backup restore failure")
        raise
    finally:
        await file.close()

@api_router.delete("/admin/backups/{name}")
async def delete_backup(name: str, user=Depends(get_super_admin)):
    await ensure_no_active_job()
    return await delete_backup_archive(name)
