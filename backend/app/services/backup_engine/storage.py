"""Supabase storage adapters for backup archives and preview media."""
from .common import *
from .jobs import report_progress


def backup_storage_config():
    base, key, _ = storage_config()
    bucket = os.environ.get(BACKUP_BUCKET_ENV, BACKUP_BUCKET).strip() or BACKUP_BUCKET
    if bucket != BACKUP_BUCKET:
        raise HTTPException(500, "يجب استخدام مخزن النسخ الاحتياطية المعتمد skylens-backups فقط")
    return base, key, BACKUP_BUCKET

async def ensure_backup_bucket_private():
    """Verify the configured backup bucket; never create or reconfigure it."""
    base, key, bucket = backup_storage_config()
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    endpoint = f"{base}/storage/v1/bucket/{quote(bucket, safe='')}"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(30, connect=10)) as session:
            response = await session.get(endpoint, headers=headers)
            if response.status_code == 404:
                raise HTTPException(404, "مخزن النسخ الاحتياطية غير موجود؛ أنشئه يدوياً كـ Private قبل استخدام النسخ الاحتياطي")
            if response.status_code != 200:
                raise HTTPException(502, "تعذر التحقق من إعدادات مخزن النسخ الاحتياطية")
            details = response.json()
            if details.get("public") is not False:
                raise HTTPException(409, "مخزن النسخ الاحتياطية يجب أن يكون خاصاً (Private) قبل استخدامه")
    except httpx.HTTPError as exc:
        logger.warning("Backup bucket privacy check failed: %s", type(exc).__name__)
        raise HTTPException(502, "تعذر التحقق من إعدادات مخزن النسخ الاحتياطية")

async def backup_storage_request(method: str, path: str, **kwargs):
    base, key, bucket = backup_storage_config()
    url = f"{base}/storage/v1{path.format(bucket=quote(bucket, safe=''))}"
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    headers.update(kwargs.pop("headers", {}))
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=20)) as session:
            response = await session.request(method, url, headers=headers, **kwargs)
    except httpx.HTTPError as exc:
        logger.warning("Supabase backup storage network error: %s", type(exc).__name__)
        raise HTTPException(502, "تعذر الاتصال بمخزن النسخ الاحتياطية في Supabase")
    if response.status_code == 404:
        raise HTTPException(404, "ملف النسخة الاحتياطية غير موجود في المخزن السحابي")
    if response.status_code not in (200, 201, 204):
        logger.error("Supabase backup storage rejected request: %s", response.status_code)
        raise HTTPException(502, "فشلت عملية النسخ الاحتياطي السحابي؛ تحقق من اسم المخزن وصلاحيات المفتاح")
    return response

async def upload_backup_cloud(path: Path):
    await ensure_backup_bucket_private()
    name = path.name
    with path.open("rb") as archive_file:
        sent = 0
        total_size = max(1, path.stat().st_size)
        async def file_chunks():
            nonlocal sent
            while True:
                chunk = await asyncio.to_thread(archive_file.read, 1024 * 1024)
                if not chunk:
                    break
                sent += len(chunk)
                report_progress(78 + int(16 * sent / total_size), "cloud_upload", f"رفع ملف النسخة إلى Supabase ({sent // (1024 * 1024)} من {max(1, total_size // (1024 * 1024))} MB).", completed=sent, total=total_size)
                yield chunk
        try:
            await backup_storage_request(
                "POST", "/object/{bucket}/" + quote(name, safe=""),
                content=file_chunks(),
                headers={"Content-Type": "application/zip" if path.suffix.lower() == ".zip" else "application/json",
                         "Content-Length": str(path.stat().st_size), "x-upsert": "true"},
            )
        except Exception as upload_error:
            # The server may have accepted the stream while the response was lost.
            # Verify the exact object before deciding that the upload failed.
            try:
                remote = await backup_storage_request("GET", "/object/{bucket}/" + quote(name, safe=""))
                local_hash = hashlib.sha256(path.read_bytes()).hexdigest()
                remote_hash = hashlib.sha256(remote.content).hexdigest()
                if local_hash == remote_hash:
                    logger.info("Supabase upload response was lost but object verification succeeded: %s", name)
                    return
            except Exception:
                pass
            raise upload_error

async def download_backup_cloud(name: str) -> bytes:
    await ensure_backup_bucket_private()
    if not re.fullmatch(r"(?:safety-)?backup-[\w\-]+\.(?:json|zip)", name or ""):
        raise HTTPException(400, "Invalid backup name")
    response = await backup_storage_request("GET", "/object/{bucket}/" + quote(name, safe=""))
    return response.content

async def media_storage_request(method: str, path: str, **kwargs):
    """Use the service key server-side only for the public preview bucket."""
    base, key, bucket = storage_config()
    url = f"{base}/storage/v1{path.format(bucket=quote(bucket, safe=''))}"
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    headers.update(kwargs.pop("headers", {}))
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=20)) as session:
            response = await session.request(method, url, headers=headers, **kwargs)
    except httpx.HTTPError as exc:
        logger.warning("Preview media storage request failed: %s", type(exc).__name__)
        raise HTTPException(502, "تعذر الاتصال بمخزن معاينات الوسائط skylens-media")
    if response.status_code not in (200, 201, 204):
        logger.error("Preview media storage returned %s for %s", response.status_code, method)
        raise HTTPException(502, "تعذر قراءة أو استعادة أحد ملفات المعاينة من skylens-media")
    return response

async def list_preview_media_objects():
    """Recursively enumerate every file below media/, including year/month folders."""
    objects, visited_prefixes = set(), set()
    limit = 1000

    async def walk(prefix: str):
        prefix = prefix.strip("/")
        if prefix in visited_prefixes:
            return
        visited_prefixes.add(prefix)
        offset = 0
        while True:
            response = await media_storage_request(
                "POST", "/object/list/{bucket}",
                json={"prefix": prefix, "limit": limit, "offset": offset,
                      "sortBy": {"column": "name", "order": "asc"}},
            )
            batch = response.json()
            if not isinstance(batch, list):
                raise HTTPException(502, "استجابة قائمة ملفات المعاينة غير صالحة")
            for item in batch:
                raw_name = str(item.get("name") or "").strip("/")
                if not raw_name:
                    continue
                if raw_name == prefix or raw_name.startswith(prefix + "/"):
                    object_path = raw_name
                else:
                    object_path = f"{prefix}/{raw_name}"
                if not _safe_archive_media_path(object_path):
                    raise HTTPException(400, "ظهر مسار غير آمن داخل مخزن المعاينات؛ أوقفت عملية النسخ")
                is_directory = item.get("id") is None and not item.get("metadata")
                if is_directory:
                    if object_path != prefix:
                        await walk(object_path)
                else:
                    objects.add(object_path)
            if len(batch) < limit:
                break
            offset += len(batch)

    await walk("media")
    return sorted(objects)

def _safe_archive_media_path(value: str) -> bool:
    if not isinstance(value, str) or not value.startswith("media/") or "\\" in value:
        return False
    normalized = posixpath.normpath(value)
    return normalized == value and not normalized.startswith("/") and all(part not in ("", ".", "..") for part in value.split("/"))

async def download_preview_media(object_path: str) -> bytes:
    if not _safe_archive_media_path(object_path):
        raise HTTPException(400, "مسار ملف معاينة غير آمن")
    response = await media_storage_request("GET", "/object/{bucket}/" + quote(object_path, safe="/"))
    return response.content

async def upload_preview_media(object_path: str, content: bytes):
    if not _safe_archive_media_path(object_path):
        raise HTTPException(400, "مسار ملف معاينة غير آمن")
    suffix = Path(object_path).suffix.lower()
    content_type = mimetypes.guess_type(object_path)[0] or "application/octet-stream"
    last_error = None
    for attempt in range(1, 4):
        try:
            await media_storage_request(
                "POST", "/object/{bucket}/" + quote(object_path, safe="/"),
                content=content,
                headers={"Content-Type": content_type, "x-upsert": "true"},
            )
            verified = await media_storage_request("GET", "/object/{bucket}/" + quote(object_path, safe="/"))
            if hashlib.sha256(verified.content).digest() != hashlib.sha256(content).digest():
                raise HTTPException(502, f"تعذر التحقق من سلامة ملف المعاينة بعد رفعه: {object_path}")
            return
        except Exception as exc:
            last_error = exc
            if attempt < 3:
                logger.warning("Preview media upload retry %s/3 for %s (%s)", attempt + 1, object_path, type(exc).__name__)
                await asyncio.sleep(1.5 * attempt)
    raise last_error
