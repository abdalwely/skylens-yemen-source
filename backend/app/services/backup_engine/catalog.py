"""List, retrieve, validate and delete stored backup archives."""
from .common import *
from datetime import datetime, timezone
from .storage import (ensure_backup_bucket_private, backup_storage_request, download_backup_cloud)
from .validation import validate_backup_payload, validate_zip_archive
from .jobs import report_progress


async def list_backup_archives():
    from datetime import datetime, timezone
    items = []
    cloud_unavailable = False
    cloud_status = None
    try:
        await ensure_backup_bucket_private()
        limit = 1000
        offset = 0
        while True:
            response = await backup_storage_request(
                "POST", "/object/list/{bucket}",
                json={"prefix": "", "limit": limit, "offset": offset,
                      "sortBy": {"column": "created_at", "order": "desc"}},
            )
            batch = response.json()
            if not isinstance(batch, list):
                raise HTTPException(502, "استجابة قائمة النسخ الاحتياطية غير صالحة")
            for item in batch:
                name = item.get("name", "")
                if re.fullmatch(r"(?:safety-)?backup-[\w\-]+\.(?:json|zip)", name):
                    backup_type = "safety" if name.startswith("safety-backup-") else "manual"
                    items.append({"name": name, "format": Path(name).suffix.lstrip("."), "size": item.get("metadata", {}).get("size", 0),
                                  "created_at": item.get("created_at") or item.get("updated_at"), "storage": "supabase",
                                  "backup_type": backup_type})
            if len(batch) < limit:
                break
            offset += len(batch)
    except HTTPException as exc:
        # Local archives remain visible if the private cloud bucket is temporarily unreachable.
        if exc.status_code not in (404, 409, 502, 503):
            raise
        cloud_unavailable = True
        cloud_status = exc.status_code
        logger.warning("Cloud backup listing unavailable; returning local archives only (%s)", exc.status_code)

    cloud_names = {item["name"] for item in items}
    for local_path in list(BACKUP_DIR.glob("*backup-*.json")) + list(BACKUP_DIR.glob("*backup-*.zip")):
        if local_path.name not in cloud_names:
            local_item = {"name": local_path.name, "format": local_path.suffix.lstrip("."), "size": local_path.stat().st_size,
                          "created_at": datetime.fromtimestamp(local_path.stat().st_mtime, tz=timezone.utc).isoformat(),
                          "storage": "local",
                          "backup_type": "safety" if local_path.name.startswith("safety-backup-") else "manual"}
            if cloud_unavailable:
                local_item["warning"] = (
                    "مخزن skylens-backups ليس خاصاً؛ لم تُعرض النسخ السحابية. أصلح إعداد Private قبل إدارة النسخ السحابية."
                    if cloud_status == 409 else
                    "تعذر التحقق من النسخ السحابية؛ المعروض هنا نسخ محلية فقط وقد توجد نسخ سحابية غير ظاهرة."
                )
            else:
                local_item["warning"] = "هذه النسخة موجودة محلياً فقط ولم يتم العثور على نسخة مطابقة لها في مخزن Supabase."
            items.append(local_item)
    if cloud_unavailable and not items:
        if cloud_status == 409:
            raise HTTPException(409, "مخزن skylens-backups يجب أن يكون Private؛ لم يتم عرض محتوياته")
        raise HTTPException(503, "تعذر الوصول إلى مخزن النسخ الاحتياطية ولا توجد نسخ محلية متاحة")
    return sorted(items, key=lambda item: item.get("created_at") or "", reverse=True)

async def read_backup_archive_with_source(name: str) -> tuple[bytes, str]:
    if not re.fullmatch(r"(?:safety-)?backup-[\w\-]+\.(?:json|zip)", name or ""):
        raise HTTPException(400, "Invalid backup name")
    local_path = BACKUP_DIR / name
    try:
        return await download_backup_cloud(name), "supabase"
    except HTTPException as exc:
        if exc.status_code not in (404, 409, 502, 503) or not local_path.is_file():
            raise
        return local_path.read_bytes(), "local"

async def read_backup_archive(name: str) -> bytes:
    content, _ = await read_backup_archive_with_source(name)
    return content

async def validate_backup_archive(name: str):
    """Validate a stored backup without changing MongoDB or either storage bucket."""
    report_progress(5, "validation_download", "تحميل ملف النسخة من موقع التخزين للتحقق منه.")
    content, source = await read_backup_archive_with_source(name)
    report_progress(12, "validation_archive", "تم تحميل النسخة؛ يجري فحص بنية الأرشيف.")
    if name.lower().endswith(".zip"):
        # ZIP parsing, hashing and media-signature checks are synchronous and can
        # take noticeable time for large archives. Keep them off the event loop so
        # FastAPI can continue serving job-status polling and other requests.
        manifest, validated, _ = await asyncio.to_thread(
            validate_zip_archive, content, include_media_content=False
        )
        return {
            "ok": True,
            "file": name,
            "format": "zip",
            "storage": source,
            "collections": {key: len(validated[collection]) for key, collection in BACKUP_COLLECTIONS.items()},
            "media_files": len(manifest.get("media_files", [])),
            "archive_size": len(content),
            "manifest_created_at": manifest.get("created_at"),
        }
    try:
        payload = await asyncio.to_thread(json_util.loads, content)
    except (ValueError, TypeError, UnicodeDecodeError):
        raise HTTPException(400, "تعذر قراءة ملف النسخة الاحتياطية JSON القديمة")
    report_progress(75, "validation_database", "فحص بيانات JSON والمجموعات والعلاقات.")
    validated = await asyncio.to_thread(validate_backup_payload, payload)
    report_progress(96, "validation_final", "اكتمل فحص النسخة القديمة.")
    return {
        "ok": True,
        "file": name,
        "format": "json",
        "storage": source,
        "collections": {key: len(validated[collection]) for key, collection in BACKUP_COLLECTIONS.items()},
        "media_files": None,
        "archive_size": len(content),
    }

async def delete_backup_archive(name: str):
    if not re.fullmatch(r"(?:safety-)?backup-[\w\-]+\.(?:json|zip)", name or ""):
        raise HTTPException(400, "Invalid backup name")
    local_path = BACKUP_DIR / name
    try:
        await ensure_backup_bucket_private()
    except HTTPException as exc:
        if exc.status_code in (404, 503) and local_path.is_file():
            local_path.unlink(missing_ok=True)
            result = {"ok": True, "storage": "local"}
            if exc.status_code == 503:
                result["warning"] = "حُذفت النسخة المحلية فقط؛ لم تتوفر إعدادات Supabase للتحقق من وجود نسخة سحابية مماثلة."
            return result
        raise
    try:
        await backup_storage_request("DELETE", "/object/{bucket}", json={"prefixes": [name]})
    except HTTPException as exc:
        if exc.status_code != 404 or not local_path.is_file():
            raise
    local_path.unlink(missing_ok=True)
    return {"ok": True}
