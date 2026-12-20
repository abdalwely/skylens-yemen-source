"""Admin content use-cases, validation and demo lifecycle orchestration."""
import re
from urllib.parse import urlsplit
from fastapi import HTTPException
from ..core.application import logger
from ..core.constants import COLLECTIONS, SEED_KEY
from ..utils.serialization import now, to_public, to_public_list
from ..repositories.admin_repository import AdminRepository
from ..repositories.settings_repository import SettingsRepository
from ..repositories.seed_repository import SeedRepository
from ..services.media_service import (
    valid_id, validate_media_fields, validate_image_fields, normalize_media_document,
    delete_storage_objects, collect_public_storage_refs,
)
from ..seeds.demo_data import (
    DEMO_CITIES, DEMO_COUNTRIES, DEMO_PAGES, DEMO_PORTFOLIO,
    DEMO_PROJECTS, DEMO_SERVICES, DEMO_SETTINGS,
)

async def _validate_relationships(resource: str, payload: dict, existing: dict | None = None):
    from ..core.database import db
    if resource == "cities":
        country_slug = payload.get("country_slug", (existing or {}).get("country_slug"))
        if country_slug and not await db.countries.find_one({"slug": country_slug}):
            raise HTTPException(422, "الدولة المرتبطة بالمدينة غير موجودة")
    if resource in {"portfolio", "projects"}:
        city_slug = payload.get("city_slug", (existing or {}).get("city_slug"))
        country_slug = payload.get("country_slug", (existing or {}).get("country_slug"))
        city = await db.cities.find_one({"slug": city_slug}) if city_slug else None
        if city_slug and not city:
            raise HTTPException(422, "المدينة المرتبطة بالعمل غير موجودة")
        if country_slug and not await db.countries.find_one({"slug": country_slug}):
            raise HTTPException(422, "الدولة المرتبطة بالعمل غير موجودة")
        if city and country_slug and city.get("country_slug") and city["country_slug"] != country_slug:
            raise HTTPException(422, "المدينة المحددة لا تتبع الدولة المحددة")


def _slug_change_targets(resource: str):
    if resource == "countries":
        return (("cities", "country_slug"), ("portfolio_items", "country_slug"), ("projects", "country_slug"))
    if resource == "cities":
        return (("portfolio_items", "city_slug"), ("projects", "city_slug"))
    return ()


async def _propagate_slug_change(resource: str, old_slug: str, new_slug: str):
    from ..core.database import db
    for collection_name, field in _slug_change_targets(resource):
        await db[collection_name].update_many({field: old_slug}, {"$set": {field: new_slug}})


async def _rollback_slug_change(resource: str, new_slug: str, old_slug: str):
    from ..core.database import db
    errors = []
    for collection_name, field in _slug_change_targets(resource):
        try:
            await db[collection_name].update_many({field: new_slug}, {"$set": {field: old_slug}})
        except Exception as exc:
            errors.append(f"{collection_name}:{type(exc).__name__}")
            logger.critical("Slug rollback failed for %s.%s: %s", collection_name, field, type(exc).__name__)
    return errors


async def _ensure_not_referenced(resource: str, slug: str):
    from ..core.database import db
    references = []
    if resource == "countries":
        references = [("cities", "country_slug"), ("portfolio_items", "country_slug"), ("projects", "country_slug")]
    elif resource == "cities":
        references = [("portfolio_items", "city_slug"), ("projects", "city_slug")]
    for collection, field in references:
        if await db[collection].find_one({field: slug}, {"_id": 1}):
            raise HTTPException(409, "لا يمكن حذف هذا السجل لأنه مرتبط بمحتوى آخر؛ احذف أو انقل العناصر المرتبطة أولاً")


SETTINGS_KEYS = ["brand_ar", "brand_en", "tagline_ar", "tagline_en", "hero_image",
    "hero_title_ar", "hero_title_en", "hero_sub_ar", "hero_sub_en", "logo_image",
    "copyright_ar", "copyright_en", "colors", "animations", "contact", "default_lang"]

SLUG_PATTERN = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*")
COLOR_VALUE_PATTERN = re.compile(
    r"^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*(?:\d{1,3}\s*,\s*){2}\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|transparent)$"
)
SOCIAL_HOSTS = {
    "instagram": {"instagram.com", "www.instagram.com"},
    "youtube": {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"},
    "x": {"x.com", "www.x.com", "twitter.com", "www.twitter.com"},
    "behance": {"behance.net", "www.behance.net"},
}
WHATSAPP_HOSTS = {"wa.me", "api.whatsapp.com", "web.whatsapp.com", "whatsapp.com", "www.whatsapp.com"}


def _safe_http_url(value: str, allowed_hosts: set[str] | None = None) -> bool:
    try:
        parsed = urlsplit(value)
        return (parsed.scheme in {"http", "https"} and bool(parsed.hostname)
                and not parsed.username and not parsed.password
                and (not allowed_hosts or parsed.hostname in allowed_hosts))
    except ValueError:
        return False


def _validate_settings_payload(payload: dict):
    if "default_lang" in payload and payload["default_lang"] not in {"ar", "en"}:
        raise HTTPException(422, "default_lang must be ar or en")
    colors = payload.get("colors")
    if colors is not None:
        if not isinstance(colors, dict):
            raise HTTPException(422, "colors must be an object")
        allowed_colors = {"background", "surface", "card", "primary", "secondary", "heading", "text", "muted", "button", "link", "border", "footer"}
        for key, value in colors.items():
            if key in allowed_colors and (not isinstance(value, str) or not COLOR_VALUE_PATTERN.fullmatch(value.strip())):
                raise HTTPException(422, f"Invalid CSS color value for {key}")
    animations = payload.get("animations")
    if animations is not None:
        if not isinstance(animations, dict):
            raise HTTPException(422, "animations must be an object")
        if animations.get("level") not in {None, "low", "medium", "high"}:
            raise HTTPException(422, "Invalid animation level")
        for key in ("enabled", "parallax", "page_transitions", "hero_motion", "cursor_fx", "respect_reduced_motion"):
            if key in animations and not isinstance(animations[key], bool):
                raise HTTPException(422, f"animations.{key} must be boolean")
    contact = payload.get("contact")
    if contact is not None:
        if not isinstance(contact, dict):
            raise HTTPException(422, "contact must be an object")
        email = str(contact.get("email") or "").strip()
        if email and (len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email)):
            raise HTTPException(422, "Invalid contact email")
        whatsapp = str(contact.get("whatsapp") or "").strip()
        if whatsapp and not re.fullmatch(r"[+0-9()\-\s]{6,30}", whatsapp) and not _safe_http_url(whatsapp, WHATSAPP_HOSTS):
            raise HTTPException(422, "WhatsApp must be a phone number or a valid WhatsApp URL")
        socials = contact.get("socials")
        if socials is not None:
            if not isinstance(socials, list) or len(socials) > 12:
                raise HTTPException(422, "contact.socials must be a list of at most 12 entries")
            for index, social in enumerate(socials):
                if not isinstance(social, dict):
                    raise HTTPException(422, f"contact.socials[{index}] must be an object")
                platform = str(social.get("platform") or "").lower()
                url = str(social.get("url") or "").strip()
                if platform and not re.fullmatch(r"[a-z0-9_-]{1,24}", platform):
                    raise HTTPException(422, f"Invalid social platform at index {index}")
                allowed_hosts = SOCIAL_HOSTS.get(platform)
                if url and not _safe_http_url(url, allowed_hosts):
                    raise HTTPException(422, f"Invalid {platform} URL at index {index}")
                for label_key in ("label_ar", "label_en"):
                    if len(str(social.get(label_key) or "")) > 100:
                        raise HTTPException(422, f"{label_key} is too long")

def _discard_legacy_coordinates(resource: str, payload: dict) -> None:
    """Ignore retired map/GPS coordinates without touching existing stored data."""
    if resource in {"countries", "cities", "portfolio", "projects"}:
        payload.pop("coordinates", None)


def _normalize_slug(value: object) -> str:
    slug = str(value or "").strip().lower()
    if not SLUG_PATTERN.fullmatch(slug):
        raise HTTPException(422, "slug must contain lowercase English letters, numbers, hyphens or underscores")
    return slug

async def list_resource(resource: str):
    if resource not in COLLECTIONS:
        raise HTTPException(404, "Unknown resource")
    docs = await AdminRepository.list(resource)
    if resource in {"portfolio", "projects"}:
        return [normalize_media_document(to_public(document)) for document in docs]
    return to_public_list(docs)

async def list_resource_page(resource: str, page: int = 1, page_size: int = 50, q: str | None = None):
    if resource not in COLLECTIONS:
        raise HTTPException(404, "Unknown resource")
    page = max(1, int(page or 1))
    page_size = min(100, max(1, int(page_size or 50)))
    query = {}
    needle = (q or "").strip()[:100]
    if needle:
        pattern = re.escape(needle)
        query = {"$or": [
            {field: {"$regex": pattern, "$options": "i"}}
            for field in ("slug", "title_ar", "title_en", "name_ar", "name_en")
        ]}
    total = await AdminRepository.count(resource, query)
    pages = (total + page_size - 1) // page_size
    if pages:
        page = min(page, pages)
    else:
        page = 1
    documents = await AdminRepository.list_page(resource, query, (page - 1) * page_size, page_size)
    if resource in {"portfolio", "projects"}:
        items = [normalize_media_document(to_public(document)) for document in documents]
    else:
        items = to_public_list(documents)
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": pages}


async def create_resource(resource: str, payload: dict):
    if resource not in COLLECTIONS:
        raise HTTPException(404, "Unknown resource")
    body = dict(payload)
    body.pop("id", None); body.pop("_id", None)
    _discard_legacy_coordinates(resource, body)
    validate_media_fields(resource, body)
    validate_image_fields(resource, body)
    body["slug"] = _normalize_slug(body.get("slug"))
    await _validate_relationships(resource, body)
    if await AdminRepository.find_by_slug(resource, body["slug"]):
        raise HTTPException(409, "slug already exists")
    if resource in {"portfolio", "projects"}:
        body.setdefault("gallery", []); body.setdefault("videos", []); body.setdefault("media", [])
    # Page content is private by default. Publishing must be an explicit admin action.
    body.setdefault("published", False if resource == "pages" else True)
    body.setdefault("is_demo", False); body.setdefault("is_hidden", False)
    body["created_at"] = now().isoformat()
    return to_public(await AdminRepository.insert(resource, body))

async def update_resource(resource: str, oid: str, payload: dict):
    if resource not in COLLECTIONS:
        raise HTTPException(404, "Unknown resource")
    from ..core.database import db
    document_id = valid_id(oid)
    body = dict(payload)
    body.pop("id", None); body.pop("_id", None); body.pop("created_at", None)
    _discard_legacy_coordinates(resource, body)
    validate_media_fields(resource, body)
    existing = await AdminRepository.find_by_id(resource, document_id)
    if not existing:
        raise HTTPException(404, "Not found")
    validate_image_fields(resource, body, existing)
    if "slug" in body:
        body["slug"] = _normalize_slug(body.get("slug"))
        duplicate = await AdminRepository.find_by_slug(resource, body["slug"])
        if duplicate and str(duplicate.get("_id")) != str(document_id):
            raise HTTPException(409, "slug already exists")
    await _validate_relationships(resource, body, existing)

    old_slug = existing.get("slug")
    new_slug = body.get("slug", old_slug)
    slug_changed = bool(old_slug and new_slug and old_slug != new_slug)
    old_country_slug = existing.get("country_slug")
    new_country_slug = body.get("country_slug", old_country_slug)
    city_country_changed = resource == "cities" and old_country_slug != new_country_slug
    body["updated_at"] = now().isoformat()
    parent_update_applied = False

    try:
        result = await AdminRepository.update(resource, document_id, body)
        if result.matched_count == 0:
            raise HTTPException(404, "Not found")
        parent_update_applied = True
        updated = await AdminRepository.find_by_id(resource, document_id)
        if not updated:
            raise RuntimeError("Updated content record could not be reloaded")
        if slug_changed:
            await _propagate_slug_change(resource, old_slug, new_slug)
        if city_country_changed:
            child_filter = {"city_slug": new_slug or old_slug}
            child_update = {"$set": {"country_slug": new_country_slug or ""}}
            await db.portfolio_items.update_many(child_filter, child_update)
            await db.projects.update_many(child_filter, child_update)
    except Exception as exc:
        if isinstance(exc, HTTPException) and exc.status_code == 404 and not parent_update_applied:
            raise
        if not parent_update_applied:
            # A network error can occur after MongoDB committed the parent update.
            try:
                current = await AdminRepository.find_by_id(resource, document_id)
                parent_update_applied = bool(current and all(current.get(key) == value for key, value in body.items()))
            except Exception:
                parent_update_applied = False
        if parent_update_applied:
            rollback_errors = []
            if city_country_changed:
                child_filter = {"city_slug": new_slug or old_slug}
                child_update = {"$set": {"country_slug": old_country_slug or ""}}
                for collection_name in ("portfolio_items", "projects"):
                    try:
                        await db[collection_name].update_many(child_filter, child_update)
                    except Exception as rollback_exc:
                        rollback_errors.append(f"{collection_name}:{type(rollback_exc).__name__}")
            if slug_changed:
                rollback_errors.extend(await _rollback_slug_change(resource, new_slug, old_slug))
            restore_set = {key: existing[key] for key in body if key in existing}
            restore_unset = {key: "" for key in body if key not in existing}
            restore_update = {}
            if restore_set:
                restore_update["$set"] = restore_set
            if restore_unset:
                restore_update["$unset"] = restore_unset
            if restore_update:
                try:
                    await db[COLLECTIONS[resource]].update_one({"_id": document_id}, restore_update)
                except Exception as rollback_exc:
                    rollback_errors.append(f"parent:{type(rollback_exc).__name__}")
            if rollback_errors:
                logger.critical("Content relationship rollback incomplete for %s/%s: %s",
                                resource, oid, ",".join(rollback_errors))
                raise HTTPException(500, "فشل تحديث العلاقات وتعذر إكمال التراجع؛ أوقف تعديلات المحتوى وراجع قاعدة البيانات فوراً") from exc
            raise HTTPException(500, "فشل تحديث العلاقات؛ تمت إعادة سجل المحتوى ومراجعه إلى حالتها السابقة") from exc
        raise

    for bucket, path in sorted(collect_public_storage_refs(existing) - collect_public_storage_refs(updated)):
        try:
            await delete_storage_objects(bucket, [path])
        except HTTPException:
            # Shared or inaccessible objects remain untouched; record update is already committed.
            pass
    return to_public(updated)


async def delete_resource(resource: str, oid: str):
    if resource not in COLLECTIONS:
        raise HTTPException(404, "Unknown resource")
    document_id = valid_id(oid)
    existing = await AdminRepository.find_by_id(resource, document_id)
    if not existing:
        raise HTTPException(404, "Not found")
    await _ensure_not_referenced(resource, existing.get("slug", ""))
    managed_refs = collect_public_storage_refs(existing)
    if managed_refs and len({bucket for bucket, _ in managed_refs}) != 1:
        raise HTTPException(409, "ملفات الوسائط موزعة على مخازن مختلفة؛ لم يتم حذف العنصر")
    result = await AdminRepository.delete(resource, document_id)
    if result.deleted_count == 0:
        raise HTTPException(404, "Not found")
    warnings = []
    if managed_refs:
        try:
            buckets = {bucket for bucket, _ in managed_refs}
            if len(buckets) == 1:
                await delete_storage_objects(next(iter(buckets)), [path for _, path in sorted(managed_refs)])
            else:
                warnings.append("تعذر تنظيف ملفات الوسائط الموزعة على أكثر من مخزن")
        except HTTPException:
            warnings.append("حُذف السجل، لكن تعذر تنظيف بعض ملفات المعاينة من التخزين")
    return {"ok": True, "deleted": oid, "warning": " ".join(dict.fromkeys(warnings))}

async def bulk_resource(resource: str, action: str, raw_ids: list[str]):
    if resource not in COLLECTIONS:
        raise HTTPException(404, "Unknown resource")
    ids = [valid_id(item) for item in raw_ids]
    if action == "hide":
        result = await AdminRepository.bulk_update(resource, ids, True)
        return {"ok": True, "affected": result.modified_count}
    if action == "show":
        result = await AdminRepository.bulk_update(resource, ids, False)
        return {"ok": True, "affected": result.modified_count}
    if action == "delete":
        documents = []
        for document_id in ids:
            document = await AdminRepository.find_by_id(resource, document_id)
            if document and document.get("is_demo") is True:
                documents.append(document)
        if resource in {"countries", "cities"}:
            # Validate every selected parent before deleting any item in the batch.
            for document in documents:
                await _ensure_not_referenced(resource, document.get("slug", ""))
        deleted = 0
        for document in documents:
            await delete_resource(resource, str(document["_id"]))
            deleted += 1
        return {"ok": True, "affected": deleted}
    raise HTTPException(400, "Unknown action")

async def update_settings(payload: dict):
    current = await SettingsRepository.get_main() or {}
    _validate_settings_payload(payload)
    validate_image_fields("settings", payload, current)
    update = {}
    for key in SETTINGS_KEYS:
        if key in payload:
            if isinstance(payload[key], dict) and isinstance(current.get(key), dict):
                update[key] = {**current[key], **payload[key]}
            else:
                update[key] = payload[key]
    update["updated_at"] = now().isoformat()
    updated = await SettingsRepository.upsert_main(update)
    for bucket, path in sorted(collect_public_storage_refs(current) - collect_public_storage_refs(updated)):
        try:
            await delete_storage_objects(bucket, [path])
        except HTTPException:
            pass
    return to_public(updated)

async def list_demo_items():
    output = []
    for resource in COLLECTIONS:
        for document in await AdminRepository.list_demo_items(resource):
            item = to_public(document)
            item["collection"] = resource
            item["image"] = document.get("cover_image") or (document.get("gallery") or [None])[0]
            item["title"] = document.get("title_ar") or document.get("name_ar") or document.get("slug")
            output.append(item)
    return output

async def set_demo_visibility(hidden: bool):
    report = {}
    for resource in COLLECTIONS:
        result = await AdminRepository.set_demo_visibility(resource, hidden)
        report[resource] = result.modified_count
    return {"ok": True, "report": report}

async def cleanup_demo():
    from ..core.database import db
    report = {}; total = 0
    public_refs = set()
    demo_countries = await db.countries.find({"is_demo": True}, {"slug": 1}).to_list(None)
    demo_cities = await db.cities.find({"is_demo": True}, {"slug": 1}).to_list(None)
    country_slugs = [item.get("slug") for item in demo_countries if item.get("slug")]
    city_slugs = [item.get("slug") for item in demo_cities if item.get("slug")]
    if country_slugs:
        non_demo_country_refs = await db.cities.find_one({"is_demo": {"$ne": True}, "country_slug": {"$in": country_slugs}}, {"_id": 1})
        non_demo_country_refs = non_demo_country_refs or await db.portfolio_items.find_one({"is_demo": {"$ne": True}, "country_slug": {"$in": country_slugs}}, {"_id": 1})
        non_demo_country_refs = non_demo_country_refs or await db.projects.find_one({"is_demo": {"$ne": True}, "country_slug": {"$in": country_slugs}}, {"_id": 1})
        if non_demo_country_refs:
            raise HTTPException(409, "لا يمكن تنظيف المحتوى التجريبي لأن محتوى فعلياً يرتبط بدولة تجريبية")
    if city_slugs:
        non_demo_city_refs = await db.portfolio_items.find_one({"is_demo": {"$ne": True}, "city_slug": {"$in": city_slugs}}, {"_id": 1})
        non_demo_city_refs = non_demo_city_refs or await db.projects.find_one({"is_demo": {"$ne": True}, "city_slug": {"$in": city_slugs}}, {"_id": 1})
        if non_demo_city_refs:
            raise HTTPException(409, "لا يمكن تنظيف المحتوى التجريبي لأن محتوى فعلياً يرتبط بمدينة تجريبية")
    for resource in COLLECTIONS:
        for document in await AdminRepository.list_demo_items(resource):
            public_refs.update(collect_public_storage_refs(document))
    # Delete child collections before their country/city parents to keep partial failures safe.
    deletion_order = [resource for resource in ("portfolio", "projects", "services", "pages", "cities", "countries") if resource in COLLECTIONS]
    for resource in deletion_order:
        result = await AdminRepository.delete_all_demo(resource)
        report[resource] = result.deleted_count
        total += result.deleted_count
    for bucket, path in sorted(public_refs):
        try:
            await delete_storage_objects(bucket, [path])
        except HTTPException:
            pass
    return {"ok": True, "report": report, "total_deleted": total}

async def restore_demo():
    timestamp = now().isoformat()
    city_country = {city["slug"]: city["country_slug"] for city in DEMO_CITIES}
    plan = {
        "countries": ("countries", [{**item, "created_at": timestamp} for item in DEMO_COUNTRIES]),
        "cities": ("cities", [{**item, "created_at": timestamp} for item in DEMO_CITIES]),
        "portfolio": ("portfolio_items", [{**item, "country_slug": city_country.get(item["city_slug"], ""), "created_at": timestamp} for item in DEMO_PORTFOLIO]),
        "services": ("services", [{**item, "created_at": timestamp} for item in DEMO_SERVICES]),
        "projects": ("projects", [{**item, "created_at": timestamp} for item in DEMO_PROJECTS]),
        "pages": ("page_contents", [{**item, "created_at": timestamp} for item in DEMO_PAGES]),
    }
    report = {}
    for resource, (collection, documents) in plan.items():
        report[resource] = await AdminRepository.restore_demo_documents(collection, documents)
    await SeedRepository.ensure_main_settings({**DEMO_SETTINGS, "updated_at": timestamp})
    if not await SeedRepository.has_seed_metadata(SEED_KEY):
        await SeedRepository.create_seed_metadata({"key": SEED_KEY, "restored_at": timestamp})
    return {"ok": True, "report": report}
