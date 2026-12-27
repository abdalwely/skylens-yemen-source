"""Media validation, normalization and Supabase storage operations."""
import os, re
from pathlib import Path
from typing import Dict, Any, List
from urllib.parse import quote, unquote, urlsplit
from uuid import uuid4
from bson import ObjectId
import httpx
from fastapi import HTTPException
from ..core.database import db
from ..core.application import logger
from ..core.constants import COLLECTIONS
from ..utils.serialization import now

def valid_id(oid: str):
    try:
        return ObjectId(oid)
    except Exception:
        raise HTTPException(400, "Invalid id")


SOCIAL_POST_HOSTS = {
    "instagram.com": "instagram",
    "www.instagram.com": "instagram",
    "m.instagram.com": "instagram",
    "facebook.com": "facebook",
    "www.facebook.com": "facebook",
    "m.facebook.com": "facebook",
    "web.facebook.com": "facebook",
    "fb.watch": "facebook",
}


MEDIA_BUCKET = "skylens-media"


def _configured_media_bucket() -> str:
    # The project policy is intentionally fixed: all new/managed media belongs
    # to this one bucket, regardless of a stale or accidental environment value.
    return MEDIA_BUCKET


def _supabase_public_bases() -> List[str]:
    values = [
        os.environ.get("SUPABASE_PUBLIC_URL", "").strip().rstrip("/"),
        os.environ.get("SUPABASE_URL", "").strip().rstrip("/"),
    ]
    return list(dict.fromkeys(value for value in values if value))


def extract_supabase_media_reference(value: str):
    """Return (bucket, object_path) only for this project's public media objects."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        parsed = urlsplit(value.strip())
        if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
            return None
        bucket = _configured_media_bucket()
        prefix = f"/storage/v1/object/public/{bucket}/"
        for base in _supabase_public_bases():
            base_parts = urlsplit(base)
            if (parsed.scheme.lower(), parsed.netloc.lower()) != (base_parts.scheme.lower(), base_parts.netloc.lower()):
                continue
            if not parsed.path.startswith(prefix):
                continue
            object_path = unquote(parsed.path[len(prefix):])
            if object_path.startswith("media/") and ".." not in object_path.split("/"):
                return bucket, object_path
    except Exception:
        return None
    return None


def verified_media_storage_reference(item: Dict[str, Any]):
    """Return a storage reference only when URL and optional metadata agree."""
    reference = extract_supabase_media_reference(str(item.get("url") or ""))
    if not reference:
        return None
    bucket = str(item.get("storage_bucket") or "")
    path = str(item.get("storage_path") or "")
    if bucket and bucket != reference[0]:
        return None
    if path and path != reference[1]:
        return None
    return reference


def is_managed_media_item(item: Dict[str, Any]) -> bool:
    reference = verified_media_storage_reference(item)
    if not reference:
        return False
    return (
        str(item.get("storage_bucket") or "") == reference[0]
        and str(item.get("storage_path") or "") == reference[1]
    )


def _social_platform(value: str) -> str:
    try:
        host = (urlsplit(value).hostname or "").lower().rstrip(".")
        return SOCIAL_POST_HOSTS.get(host, "")
    except Exception:
        return ""


def _legacy_media_item(media_id: str, kind: str, url: str, sort_order: int) -> Dict[str, Any]:
    item = {
        "id": media_id,
        "kind": kind,
        "url": str(url or "").strip(),
        "visible": True,
        "sort_order": sort_order,
        "legacy": True,
        "needs_upload": True,
        "alt": "",
        "original_url": "",
        "platform": "",
        "storage_path": "",
        "storage_bucket": "",
    }
    reference = extract_supabase_media_reference(item["url"])
    if reference:
        item["storage_bucket"], item["storage_path"] = reference
        item["legacy"] = False
        item["needs_upload"] = False
    else:
        platform = _social_platform(item["url"])
        if platform:
            item["original_url"] = item["url"]
            item["platform"] = platform
    return item


def normalize_gallery_images(document: Dict[str, Any], public: bool = False) -> Dict[str, Any]:
    """Filter legacy gallery_images to managed media URLs in public responses."""
    doc = dict(document or {})
    images = doc.get("gallery_images")
    if not public or not isinstance(images, list):
        return doc
    normalized = []
    for raw in images:
        if isinstance(raw, str):
            if extract_supabase_media_reference(raw):
                normalized.append(raw)
            continue
        if not isinstance(raw, dict):
            continue
        item = dict(raw)
        url = item.get("url")
        reference = extract_supabase_media_reference(url) if isinstance(url, str) else None
        if not reference:
            continue
        item["storage_bucket"], item["storage_path"] = reference
        for key in ("original_storage_path", "original_storage_bucket", "original_url_private", "legacy_source_url", "legacy", "needs_upload"):
            item.pop(key, None)
        normalized.append(item)
    doc["gallery_images"] = normalized
    return doc


def normalize_media_document(doc: Dict[str, Any], public: bool = False) -> Dict[str, Any]:
    """Expose only Supabase-hosted media publicly; preserve old entries for admin migration."""
    doc = dict(doc)
    media = doc.get("media")
    if isinstance(media, list) and (media or not (doc.get("gallery") or doc.get("videos"))):
        def media_sort_key(value):
            if not isinstance(value, dict):
                return 0
            try:
                return int(value.get("sort_order", 0))
            except (TypeError, ValueError):
                return 0

        ordered = sorted(media, key=media_sort_key)
        normalized = []
        for index, raw in enumerate(ordered):
            if not isinstance(raw, dict):
                continue
            item = dict(raw)
            item.setdefault("id", f"legacy-media-{index}")
            item.setdefault("kind", "image")
            item.setdefault("sort_order", index)
            item.setdefault("visible", True)
            item.setdefault("alt", "")
            item.setdefault("original_url", "")
            item.setdefault("platform", "")
            item.setdefault("storage_path", "")
            item.setdefault("storage_bucket", "")
            poster_url = str(item.get("poster_url") or "").strip()
            if poster_url and not extract_supabase_media_reference(poster_url):
                item.pop("poster_url", None)
            reference = extract_supabase_media_reference(str(item.get("url") or ""))
            if reference:
                # The verified public URL is authoritative for older records with missing/stale metadata.
                item["storage_bucket"], item["storage_path"] = reference
            managed = is_managed_media_item(item)
            if managed:
                item.pop("legacy", None)
                item.pop("needs_upload", None)
            else:
                item["legacy"] = True
                item["needs_upload"] = True
                # Do not trust stale storage metadata when it does not match the URL.
                item["storage_path"] = ""
                item["storage_bucket"] = ""

            original_url = str(item.get("original_url") or "").strip()
            original_platform = _social_platform(original_url) if original_url else ""
            media_url_platform = _social_platform(str(item.get("url") or ""))
            if original_url and not original_platform:
                item["legacy_source_url"] = original_url
                item["original_url"] = ""
                item["platform"] = ""
            elif original_platform:
                item["platform"] = original_platform
            if media_url_platform and not _social_platform(str(item.get("original_url") or "")):
                if item.get("original_url"):
                    item["legacy_source_url"] = item["original_url"]
                item["original_url"] = item.get("url", "")
                item["platform"] = media_url_platform

            if not public:
                item["preview_only"] = bool(
                    item.get("preview_only")
                    or (item.get("original_storage_path") or item.get("original_storage_bucket"))
                )
                item["_persisted"] = True
                normalized.append(item)
            elif managed and item.get("visible", True):
                # Legacy records may contain a preview URL and an obsolete private-original reference.
                # Keep only a boolean hint; all current media is stored in the public media bucket.
                item["preview_only"] = bool(
                    item.get("preview_only")
                    or (item.get("original_storage_path") or item.get("original_storage_bucket"))
                )
                item.pop("_persisted", None)
                item.pop("legacy", None)
                item.pop("needs_upload", None)
                item.pop("legacy_source_url", None)
                item.pop("original_storage_path", None)
                item.pop("original_storage_bucket", None)
                normalized.append(item)
        doc["media"] = normalized
        if public:
            # Do not leak legacy external URLs or obsolete private object URLs
            # through old gallery/videos fields; the unified media array is canonical.
            doc.pop("gallery", None)
            doc.pop("videos", None)
            doc = normalize_gallery_images(doc, public=True)
        return doc

    legacy = []
    for i, raw in enumerate(doc.get("gallery") or []):
        url = raw.get("url") if isinstance(raw, dict) else raw
        if url:
            legacy.append(_legacy_media_item(f"legacy-image-{i}", "image", url, len(legacy)))
    for i, raw in enumerate(doc.get("videos") or []):
        url = raw.get("url") if isinstance(raw, dict) else raw
        if url:
            legacy.append(_legacy_media_item(f"legacy-video-{i}", "video", url, len(legacy)))
    if public:
        doc["media"] = [
            item for item in legacy
            if item.get("visible", True) and is_managed_media_item(item)
        ]
    else:
        for item in legacy:
            item["_persisted"] = True
        doc["media"] = legacy
    if public:
        doc.pop("gallery", None)
        doc.pop("videos", None)
        doc = normalize_gallery_images(doc, public=True)
    return doc


def validate_image_fields(resource: str, body: Dict[str, Any], existing: Dict[str, Any] | None = None):
    """Require newly supplied site images to use the single managed media bucket.

    Unchanged legacy URLs are allowed so editing unrelated content does not
    break existing records; replacing them requires a newly uploaded managed URL.
    """
    existing = existing or {}
    for field in ("cover_image", "intro_image", "hero_image", "logo_image"):
        if field not in body:
            continue
        value = body.get(field)
        if not value:
            continue
        if not isinstance(value, str):
            raise HTTPException(422, f"{field} must be a managed Supabase media URL")
        if not extract_supabase_media_reference(value) and value != existing.get(field):
            raise HTTPException(422, f"يجب رفع الصورة الجديدة إلى مخزن skylens-media قبل حفظ الحقل {field}")

    if "gallery_images" in body:
        values = body.get("gallery_images")
        if not isinstance(values, list):
            raise HTTPException(422, "gallery_images must be a list")
        previous = set()
        for item in existing.get("gallery_images") or []:
            old_url = item.get("url") if isinstance(item, dict) else item
            if isinstance(old_url, str) and old_url:
                previous.add(old_url)
        for index, item in enumerate(values):
            url = item.get("url") if isinstance(item, dict) else item
            if not url:
                continue
            if not isinstance(url, str):
                raise HTTPException(422, f"gallery_images[{index}] must contain a URL")
            if not extract_supabase_media_reference(url) and url not in previous:
                raise HTTPException(422, f"يجب رفع الصورة الجديدة إلى مخزن skylens-media قبل حفظ gallery_images[{index}]")


def validate_media_fields(resource: str, body: Dict[str, Any]):
    """Validate unified media; newly added media must reference an uploaded Supabase object.

    Legacy external/social URLs are accepted only when explicitly marked legacy by
    normalize_media_document, so old records can be edited without losing data.
    They are never exposed by public media normalization.
    """
    if resource not in {"portfolio", "projects"}:
        return

    # gallery/videos are read-only legacy fields. The admin UI no longer edits them.
    body.pop("gallery", None)
    body.pop("videos", None)

    if "media" in body:
        values = body["media"]
        if not isinstance(values, list):
            raise HTTPException(422, "media must be a list")
        cleaned_media = []
        seen_ids = set()
        for index, item in enumerate(values):
            if not isinstance(item, dict):
                raise HTTPException(422, f"Invalid media item at media[{index}]")
            mid = str(item.get("id") or uuid4().hex).strip()
            kind = item.get("kind")
            url = str(item.get("url") or "").strip()
            is_legacy = bool(item.get("legacy"))
            if not mid:
                raise HTTPException(422, f"Missing media id at media[{index}]")
            if kind not in {"image", "video"}:
                raise HTTPException(422, f"Media kind must be image or video at media[{index}]")
            if mid in seen_ids:
                raise HTTPException(422, f"Duplicate media id: {mid}")
            seen_ids.add(mid)

            if url and not is_legacy:
                try:
                    parsed = urlsplit(url)
                    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
                        raise ValueError("invalid media URL")
                except Exception:
                    raise HTTPException(422, f"Invalid media URL at media[{index}] (id={mid})")

            storage_path = str(item.get("storage_path") or "").strip()
            storage_bucket = str(item.get("storage_bucket") or "").strip()
            if bool(storage_path) != bool(storage_bucket):
                raise HTTPException(422, f"Incomplete Supabase storage reference at media[{index}] (id={mid})")

            if storage_path and storage_bucket:
                if not storage_path.startswith("media/") or ".." in storage_path.split("/"):
                    raise HTTPException(422, f"Invalid Supabase storage path at media[{index}] (id={mid})")
                if not is_managed_media_item({"url": url, "storage_path": storage_path, "storage_bucket": storage_bucket}):
                    raise HTTPException(422, f"The media URL does not match its Supabase file at media[{index}] (id={mid})")
                is_legacy = False
            elif not is_legacy:
                raise HTTPException(422, f"يجب رفع الوسيط إلى Supabase قبل حفظه: media[{index}] ({mid})")

            original_url = str(item.get("original_url") or "").strip()
            if original_url and not is_legacy:
                try:
                    parsed_original = urlsplit(original_url)
                    if parsed_original.scheme not in {"http", "https"} or not parsed_original.hostname or parsed_original.username or parsed_original.password:
                        raise ValueError("invalid original post URL")
                except Exception:
                    raise HTTPException(422, f"Invalid original post URL at media[{index}] (id={mid})")

            platform = str(item.get("platform") or "")
            if platform not in {"", "instagram", "facebook", "youtube", "other"}:
                raise HTTPException(422, f"Invalid media platform at media[{index}] (id={mid})")
            inferred_platform = _social_platform(original_url) if original_url else ""
            if original_url and not is_legacy and not inferred_platform:
                raise HTTPException(422, f"رابط المنشور الأصلي يجب أن يكون من Instagram أو Facebook في media[{index}]")
            if inferred_platform:
                platform = inferred_platform

            # Obsolete original-storage fields are retained as inert legacy metadata only.
            # They are never validated, uploaded, signed, or deleted.
            original_storage_path = str(item.get("original_storage_path") or "").strip()
            original_storage_bucket = str(item.get("original_storage_bucket") or "").strip()
            preview_only = bool(item.get("preview_only") or (original_storage_path or original_storage_bucket))
            poster_url = str(item.get("poster_url") or item.get("poster") or "").strip()
            if poster_url and not extract_supabase_media_reference(poster_url):
                raise HTTPException(422, f"يجب أن تكون صورة Poster من مخزن skylens-media في media[{index}]")

            cleaned_media.append({
                "id": mid,
                "kind": kind,
                "url": url,
                "poster_url": poster_url,
                "storage_path": storage_path,
                "storage_bucket": storage_bucket,
                "original_storage_path": original_storage_path,
                "original_storage_bucket": original_storage_bucket,
                "preview_only": preview_only,
                "original_url": original_url,
                "platform": platform,
                "visible": bool(item.get("visible", True)),
                "sort_order": index,
                "alt": str(item.get("alt") or "")[:240],
                "legacy": is_legacy,
                "legacy_source_url": str(item.get("legacy_source_url") or "")[:2048],
            })
        body["media"] = cleaned_media

    # The project-level source_url is retained for old records but no longer used
    # for rendering; original post links belong to individual media items.
    if "source_url" in body:
        body.pop("source_url", None)
    if "source_platform" in body:
        body.pop("source_platform", None)



def collect_public_storage_refs(value):
    """Collect managed public media objects referenced anywhere in a content document."""
    refs = set()
    if isinstance(value, str):
        reference = extract_supabase_media_reference(value)
        if reference:
            refs.add(reference)
    elif isinstance(value, list):
        for item in value:
            refs.update(collect_public_storage_refs(item))
    elif isinstance(value, dict):
        for item in value.values():
            refs.update(collect_public_storage_refs(item))
    return refs


def storage_config():
    base = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    configured_bucket = os.environ.get("SUPABASE_STORAGE_BUCKET", MEDIA_BUCKET).strip() or MEDIA_BUCKET
    if not base or not key:
        raise HTTPException(503, "خدمة التخزين غير مهيأة. راجع إعدادات Supabase في الخادم.")
    if configured_bucket != MEDIA_BUCKET:
        raise HTTPException(500, "يجب استخدام مخزن الوسائط المعتمد skylens-media فقط")
    return base, key, MEDIA_BUCKET


def valid_file_signature(ext: str, data: bytes) -> bool:
    checks = {
        ".jpg": data.startswith(b"\xff\xd8\xff"),
        ".jpeg": data.startswith(b"\xff\xd8\xff"),
        ".png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        ".gif": data.startswith((b"GIF87a", b"GIF89a")),
        ".webp": data.startswith(b"RIFF") and data[8:12] == b"WEBP",
        ".mp4": len(data) >= 12 and data[4:8] == b"ftyp",
        ".mov": len(data) >= 12 and data[4:8] == b"ftyp",
        ".webm": data.startswith(b"\x1a\x45\xdf\xa3"),
    }
    return checks.get(ext, False)



async def _storage_reference_is_used(bucket: str, object_path: str) -> bool:
    """Avoid deleting a public media object while any content/settings document uses it.

    Match the object URL suffix instead of one configured public hostname: a
    deployment may change its Supabase public URL while old records still point
    to the previous hostname.
    """
    suffix = re.escape(
        f"/storage/v1/object/public/{quote(bucket, safe='')}/{quote(object_path, safe='/')}"
    ) + r"(?:\?.*)?$"
    url_match = {"$regex": suffix}
    clauses = [
        {"media": {"$elemMatch": {"storage_bucket": bucket, "storage_path": object_path}}},
        {"media.url": url_match}, {"cover_image": url_match}, {"intro_image": url_match},
        {"gallery": url_match}, {"gallery.url": url_match},
        {"videos": url_match}, {"videos.url": url_match},
        {"gallery_images": url_match}, {"gallery_images.url": url_match},
    ]
    for collection_name in COLLECTIONS.values():
        if await db[collection_name].find_one({"$or": clauses}, {"_id": 1}):
            return True
    settings_clauses = [{"hero_image": url_match}, {"logo_image": url_match}]
    if await db.site_settings.find_one({"$or": settings_clauses}, {"_id": 1}):
        return True
    return False


async def delete_storage_objects(bucket: str, object_paths: List[str]):
    if not object_paths:
        return
    base, key, configured_bucket = storage_config()
    if bucket != configured_bucket or any(not p.startswith("media/") or ".." in p.split("/") for p in object_paths):
        raise HTTPException(400, "مرجع ملف التخزين غير صالح")
    referenced = [path for path in object_paths if await _storage_reference_is_used(bucket, path)]
    if referenced:
        raise HTTPException(409, "لا يمكن حذف ملف ما زال مرتبطاً بمحتوى منشور أو إعدادات الموقع")
    endpoint = f"{base}/storage/v1/object/{quote(bucket, safe='')}"
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    try:
        async with httpx.AsyncClient(timeout=45) as session:
            response = await session.request("DELETE", endpoint, headers=headers, json={"prefixes": object_paths})
    except httpx.HTTPError:
        raise HTTPException(502, "تعذر الاتصال بمخزن الملفات؛ لم يتم حذف سجل الوسائط")
    if response.status_code not in (200, 204):
        logger.error("Supabase batch delete failed: %s", response.status_code)
        raise HTTPException(502, "فشل حذف الملف من التخزين؛ لم يتم حذف سجل الوسائط")


async def delete_storage_object(bucket: str, object_path: str):
    await delete_storage_objects(bucket, [object_path])




IMAGE_UPLOAD_TYPES = {".jpg": ("image/jpeg", 8), ".jpeg": ("image/jpeg", 8),
                      ".png": ("image/png", 8), ".webp": ("image/webp", 8),
                      ".gif": ("image/gif", 8)}
VIDEO_UPLOAD_TYPES = {".mp4": ("video/mp4", 25), ".webm": ("video/webm", 25),
                      ".mov": ("video/quicktime", 25)}

async def upload_media_file(file, kind: str):
    """Upload exactly one canonical image or video to the configured public media bucket."""
    if kind not in {"image", "video"}:
        raise HTTPException(400, "نوع الوسيط غير صالح")
    ext = Path(file.filename or "").suffix.lower()
    allowed = IMAGE_UPLOAD_TYPES if kind == "image" else VIDEO_UPLOAD_TYPES
    if ext not in allowed:
        raise HTTPException(400, "صيغة الملف غير مدعومة")
    mime, max_mb = allowed[ext]
    content = await file.read(max_mb * 1024 * 1024 + 1)
    if not content:
        raise HTTPException(400, "الملف فارغ")
    if len(content) > max_mb * 1024 * 1024:
        raise HTTPException(413, f"الحد الأقصى لهذا النوع {max_mb}MB")
    if not valid_file_signature(ext, content):
        raise HTTPException(400, "محتوى الملف لا يتطابق مع امتداده")
    base, key, bucket = storage_config()
    object_path = f"media/{now().strftime('%Y/%m')}/{uuid4().hex}{ext}"
    encoded = quote(object_path, safe="/")
    endpoint = f"{base}/storage/v1/object/{quote(bucket, safe='')}/{encoded}"
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": mime,
               "Cache-Control": "public, max-age=31536000, immutable", "x-upsert": "false"}
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(90, connect=15)) as session:
            response = await session.post(endpoint, content=content, headers=headers)
    except httpx.HTTPError as exc:
        logger.warning("Supabase upload network error: %s", type(exc).__name__)
        raise HTTPException(502, "تعذر الاتصال بمخزن Supabase")
    if response.status_code not in (200, 201):
        logger.error("Supabase upload rejected (%s)", response.status_code)
        raise HTTPException(502, "فشل رفع الملف إلى Supabase. تحقق من إعدادات Bucket وحجمه وصلاحيات المفتاح.")
    public_base = os.environ.get("SUPABASE_PUBLIC_URL", "").strip().rstrip("/") or base
    public_url = f"{public_base}/storage/v1/object/public/{quote(bucket, safe='')}/{encoded}"
    return {"url": public_url, "storage_path": object_path, "storage_bucket": bucket,
            "name": Path(file.filename or "media").name, "size": len(content),
            "content_type": mime, "kind": kind, "private": False} 



