"""Authenticated media library and upload endpoints."""
from typing import Any, Dict
from fastapi import Depends, File, Form, HTTPException, UploadFile, Response
from ...core.application import api_router, logger
from ...core.constants import COLLECTIONS, PUBLIC
from ...utils.serialization import now, to_public_list
from ...repositories.media_repository import MediaRepository
from ...repositories.settings_repository import SettingsRepository
from ...repositories.content_repository import ContentRepository
from ...core.security import get_current_admin, get_current_editor
from ...schemas.media import StorageDeleteBody
from ...services.media_service import (valid_id, validate_media_fields, normalize_media_document, upload_media_file,
    verified_media_storage_reference, extract_supabase_media_reference, delete_storage_objects,
    delete_storage_object, storage_config, valid_file_signature, _legacy_media_item)


@api_router.get("/admin/stats")
async def admin_stats(user=Depends(get_current_admin)):
    out = {}
    for res, coll in COLLECTIONS.items():
        out[res] = {
            "total": await MediaRepository.count(res, {}),
            "published": await MediaRepository.count(res, PUBLIC),
            "demo": await MediaRepository.count(res, {"is_demo": True}),
            "hidden": await MediaRepository.count(res, {"is_hidden": True}),
        }
    latest = await MediaRepository.latest_works(5)
    return {"collections": out, "latest_works": to_public_list(latest)}


@api_router.get("/admin/media")
async def admin_media(user=Depends(get_current_admin)):
    usage = {}
    kinds = {}

    def add(url, collection, slug, field, title, kind="image", storage_path="", storage_bucket=""):
        reference = extract_supabase_media_reference(str(url or ""))
        if not reference:
            return
        if storage_path and storage_path != reference[1]:
            return
        if storage_bucket and storage_bucket != reference[0]:
            return
        usage.setdefault(url, []).append(
            {"collection": collection, "slug": slug, "field": field, "title": title})
        kinds[url] = kind

    for res, coll in COLLECTIONS.items():
        docs = await MediaRepository.list_all(res)
        for d in docs:
            title = d.get("title_ar") or d.get("name_ar") or d.get("slug", "")
            add(d.get("cover_image"), res, d.get("slug", ""), "cover_image", title, "image")
            add(d.get("intro_image"), res, d.get("slug", ""), "intro_image", title, "image")
            for i, image in enumerate(d.get("gallery_images") or []):
                image_url = image.get("url") if isinstance(image, dict) else image
                add(image_url, res, d.get("slug", ""), f"gallery_images[{i}]", title, "image")
            if isinstance(d.get("media"), list):
                for i, item in enumerate(d.get("media") or []):
                    if not isinstance(item, dict):
                        continue
                    reference = verified_media_storage_reference(item)
                    if reference:
                        add(item.get("url"), res, d.get("slug", ""), f"media[{i}]", title,
                            item.get("kind", "image"), reference[1], reference[0])
            else:
                for i, value in enumerate(d.get("gallery") or []):
                    add(value, res, d.get("slug", ""), f"gallery[{i}]", title, "image")
                for i, value in enumerate(d.get("videos") or []):
                    add(value, res, d.get("slug", ""), f"videos[{i}]", title, "video")
    settings = await SettingsRepository.get_main()
    if settings:
        add(settings.get("hero_image"), "settings", "main", "hero_image", "Site hero", "image")
        add(settings.get("logo_image"), "settings", "main", "logo_image", "Site logo", "image")
    return [{"url": url, "kind": kinds.get(url, "image"), "used_in": locations}
            for url, locations in usage.items()]




@api_router.post("/admin/upload")
async def admin_upload(file: UploadFile = File(...), kind: str = Form("image"),
                       user=Depends(get_current_editor)):
    return await upload_media_file(file, kind)



@api_router.delete("/admin/storage/object")
async def admin_delete_unattached_storage(body: StorageDeleteBody, user=Depends(get_current_editor)):
    await delete_storage_object(body.bucket, body.path)
    return {"ok": True}


@api_router.delete("/admin/storage/private-object")
async def admin_delete_private_storage(body: StorageDeleteBody, user=Depends(get_current_editor)):
    # Kept only so older clients receive a clear response instead of a broken route.
    raise HTTPException(410, "لم يعد تخزين أصول الوسائط في مخزن منفصل مدعوماً؛ استخدم skylens-media فقط.")


@api_router.delete("/admin/{resource}/{oid}/media/{media_id}")
async def admin_delete_media(resource: str, oid: str, media_id: str, user=Depends(get_current_editor)):
    coll = COLLECTIONS.get(resource)
    if resource not in {"portfolio", "projects"} or not coll:
        raise HTTPException(404, "Unknown media resource")
    _id = valid_id(oid)
    doc = await MediaRepository.find_item(resource, _id)
    if not doc:
        raise HTTPException(404, "العنصر غير موجود")
    media = doc.get("media") or []
    item = next((m for m in media if str(m.get("id")) == media_id), None)
    if not item:
        raise HTTPException(404, "الوسيط غير موجود")
    storage_reference = verified_media_storage_reference(item)
    result = await MediaRepository.remove_media_item(resource, _id, media_id, now().isoformat())
    if result.modified_count == 0:
        raise HTTPException(409, "تعذر تحديث سجل الوسائط؛ لم يتم حذف الملف")
    warning = ""
    if storage_reference:
        try:
            await delete_storage_object(storage_reference[0], storage_reference[1])
        except HTTPException:
            warning = "تم حذف الوسيط من المعرض، لكن تعذر تنظيف ملف المعاينة من التخزين."
    return {"ok": True, "warning": warning}


@api_router.post("/admin/{resource}/{oid}/media/{media_id}/replace")
async def admin_replace_media(resource: str, oid: str, media_id: str, body: Dict[str, Any], user=Depends(get_current_editor)):
    coll = COLLECTIONS.get(resource)
    if resource not in {"portfolio", "projects"} or not coll:
        raise HTTPException(404, "Unknown media resource")
    _id = valid_id(oid)
    doc = await MediaRepository.find_item(resource, _id)
    if not doc:
        raise HTTPException(404, "العنصر غير موجود")
    current = list(doc.get("media") or [])
    index = next((i for i, m in enumerate(current) if str(m.get("id")) == media_id), None)
    if index is None:
        raise HTTPException(404, "الوسيط غير موجود")
    new_media = body.get("media")
    if not isinstance(new_media, dict):
        raise HTTPException(422, "بيانات الوسيط الجديد غير صالحة")
    payload = {"media": [new_media]}
    validate_media_fields(resource, payload)
    replacement = payload["media"][0]
    if not replacement.get("storage_path") or not replacement.get("storage_bucket"):
        raise HTTPException(422, "يجب رفع الملف الجديد إلى التخزين أولاً")
    _, _, configured_bucket = storage_config()
    if replacement.get("storage_bucket") != configured_bucket:
        raise HTTPException(422, "ملف الاستبدال لا ينتمي إلى مخزن المشروع")
    old = current[index]
    replacement["id"] = media_id
    replacement["sort_order"] = int(old.get("sort_order", index))
    replacement["visible"] = old.get("visible", True)
    current[index] = replacement
    update_result = await MediaRepository.update_item(
        resource, _id, {"media": current, "updated_at": now().isoformat()}
    )
    if update_result.matched_count == 0:
        raise HTTPException(404, "العنصر لم يعد موجوداً؛ لم يتم حذف الملف السابق")
    warning = ""
    old_reference = verified_media_storage_reference(old)
    if old_reference:
        try:
            await delete_storage_object(old_reference[0], old_reference[1])
        except HTTPException:
            logger.exception("Old media cleanup failed after successful replacement")
            warning = "تم الاستبدال، لكن تعذر حذف الملف القديم من التخزين. يمكن تنظيفه لاحقاً."
    return {"ok": True, "media": replacement, "warning": warning}




@api_router.get("/media/{resource}/{slug}/{media_id}/signed-url")
async def public_media_signed_url(resource: str, slug: str, media_id: str, response: Response):
    """Resolve the public playback URL for a visible video on published content."""
    response.headers["Cache-Control"] = "no-store, private"
    response.headers["Pragma"] = "no-cache"
    if resource not in {"portfolio", "projects"}:
        raise HTTPException(404, "Media not found")
    doc = await ContentRepository.find_by_slug(resource, slug, published=True)
    if not doc:
        raise HTTPException(404, "Media not found")
    stored_media = doc.get("media") if isinstance(doc.get("media"), list) else []
    item = next((m for m in stored_media if isinstance(m, dict) and str(m.get("id") or "") == media_id), None)
    if item is None:
        item = next((m for index, m in enumerate(stored_media)
                     if isinstance(m, dict) and not m.get("id") and media_id == f"legacy-media-{index}"), None)
    if item is None:
        legacy_items = []
        for index, value in enumerate(doc.get("gallery") or []):
            legacy_items.append(_legacy_media_item(f"legacy-image-{index}", "image", str(value), len(legacy_items)))
        for index, value in enumerate(doc.get("videos") or []):
            legacy_items.append(_legacy_media_item(f"legacy-video-{index}", "video", str(value), len(legacy_items)))
        item = next((m for m in legacy_items if m.get("id") == media_id), None)
    if not item or item.get("visible", True) is False or item.get("kind") != "video":
        raise HTTPException(404, "Media not found")
    # Current media playback is always served from the single public media bucket.
    # A legacy preview-only record is not treated as a playable video.
    if item.get("preview_only") or item.get("original_storage_path") or item.get("original_storage_bucket"):
        raise HTTPException(410, "هذا الفيديو من سجل قديم ويحتوي على معاينة فقط؛ لا يتوفر ملف تشغيل عام له.")
    public_reference = verified_media_storage_reference(item)
    if public_reference:
        return {"url": item.get("url"), "expires_in": 0, "legacy_public": True}
    raise HTTPException(404, "Media file is unavailable")
