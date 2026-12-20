"""Public read-only content API."""
from typing import Optional
from fastapi import HTTPException
from urllib.parse import urlsplit
import re
from ...core.application import api_router
from ...core.constants import PUBLIC
from ...utils.serialization import to_public, to_public_list, to_public_safe, to_public_list_safe, strip_private_storage_metadata
from ...repositories.content_repository import ContentRepository
from ...services.media_service import normalize_media_document, normalize_gallery_images
from ...repositories.settings_repository import SettingsRepository
from ...repositories.health_repository import HealthRepository


def public_portfolio_card(document):
    item = normalize_media_document(to_public(document), public=True)
    item = strip_private_storage_metadata(item)
    item["entry_kind"] = "portfolio"
    return item


def public_project_card(document):
    item = normalize_media_document(to_public(document), public=True)
    item = strip_private_storage_metadata(item)
    item["entry_kind"] = "project"
    item["type"] = "project"
    return item

@api_router.get("/")
async def root():
    return {"service": "skylens-yemen", "status": "ok"}


@api_router.get("/health")
async def health():
    try:
        await HealthRepository.ping()
    except Exception:
        raise HTTPException(503, "Database is unavailable")
    return {"status": "healthy", "database": "connected"}


def _public_settings_payload(document):
    if not isinstance(document, dict):
        return {}
    allowed = {
        "brand_ar", "brand_en", "tagline_ar", "tagline_en", "hero_image",
        "hero_title_ar", "hero_title_en", "hero_sub_ar", "hero_sub_en", "logo_image",
        "copyright_ar", "copyright_en", "default_lang",
    }
    result = {}
    for key in allowed:
        value = document.get(key)
        if key == "default_lang":
            if value in {"ar", "en"}:
                result[key] = value
        elif isinstance(value, str):
            result[key] = value[:1000]

    color_keys = {"background", "surface", "card", "primary", "secondary", "heading", "text", "muted", "button", "link", "border", "footer"}
    color_pattern = re.compile(r"^(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*(?:\d{1,3}\s*,\s*){2}\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|transparent)$")
    colors = document.get("colors") if isinstance(document.get("colors"), dict) else {}
    result["colors"] = {key: value for key, value in colors.items()
                         if key in color_keys and isinstance(value, str) and color_pattern.fullmatch(value.strip())}

    animation_keys = {"enabled", "parallax", "page_transitions", "hero_motion", "cursor_fx", "respect_reduced_motion", "level"}
    animations = document.get("animations") if isinstance(document.get("animations"), dict) else {}
    result["animations"] = {key: value for key, value in animations.items()
                             if (key == "level" and value in {"low", "medium", "high"})
                             or (key in animation_keys - {"level"} and isinstance(value, bool))}

    social_hosts = {
        "instagram": {"instagram.com", "www.instagram.com"},
        "youtube": {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"},
        "x": {"x.com", "www.x.com", "twitter.com", "www.twitter.com"},
        "behance": {"behance.net", "www.behance.net"},
        "facebook": {"facebook.com", "www.facebook.com", "m.facebook.com"},
        "tiktok": {"tiktok.com", "www.tiktok.com"},
    }

    def safe_url(value, hosts=None):
        try:
            parsed = urlsplit(value)
            return parsed.scheme in {"http", "https"} and bool(parsed.hostname) and not parsed.username and not parsed.password and (hosts is None or parsed.hostname in hosts)
        except ValueError:
            return False

    contact = document.get("contact") if isinstance(document.get("contact"), dict) else {}
    public_contact = {}
    email = str(contact.get("email") or "").strip()
    if len(email) <= 254 and (not email or re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email)):
        if email:
            public_contact["email"] = email
    whatsapp = str(contact.get("whatsapp") or "").strip()
    if re.fullmatch(r"[+0-9()\-\s]{6,30}", whatsapp) or safe_url(whatsapp, {"wa.me", "api.whatsapp.com", "web.whatsapp.com", "whatsapp.com", "www.whatsapp.com"}):
        if whatsapp:
            public_contact["whatsapp"] = whatsapp
    label = contact.get("whatsapp_label")
    if isinstance(label, str):
        public_contact["whatsapp_label"] = label[:80]

    socials = []
    social_items = contact.get("socials") if isinstance(contact.get("socials"), list) else []
    for item in social_items[:12]:
        if not isinstance(item, dict):
            continue
        platform = str(item.get("platform") or "").lower()
        url = str(item.get("url") or "").strip()
        if platform and not re.fullmatch(r"[a-z0-9_-]{1,24}", platform):
            continue
        if not safe_url(url, social_hosts.get(platform)):
            continue
        socials.append({key: str(item.get(key) or "")[:100] for key in ("platform", "url", "label_ar", "label_en")})
    public_contact["socials"] = socials
    result["contact"] = public_contact
    return strip_private_storage_metadata(to_public_safe(result))


@api_router.get("/settings")
async def get_settings():
    doc = await SettingsRepository.get_main()
    return _public_settings_payload(doc)


@api_router.get("/stats")
async def stats():
    return {
        "works": (await ContentRepository.count("portfolio", PUBLIC)) + (await ContentRepository.count("projects", PUBLIC)),
        "countries": await ContentRepository.count("countries", PUBLIC),
        "cities": await ContentRepository.count("cities", PUBLIC),
        "services": await ContentRepository.count("services", PUBLIC),
        "projects": await ContentRepository.count("projects", PUBLIC),
    }


@api_router.get("/countries")
async def list_countries():
    docs = await ContentRepository.find_published("countries", sort=[("sort_order", 1)])
    out = to_public_list_safe(docs)
    for c in out:
        c["cities_count"] = await ContentRepository.count("cities", {**PUBLIC, "country_slug": c["slug"]})
        c["works_count"] = (await ContentRepository.count("portfolio", {**PUBLIC, "country_slug": c["slug"]}) +
                            await ContentRepository.count("projects", {**PUBLIC, "country_slug": c["slug"]}))
    return out


@api_router.get("/countries/{slug}")
async def get_country(slug: str):
    doc = await ContentRepository.find_by_slug("countries", slug)
    if not doc:
        raise HTTPException(404, "Country not found")
    out = to_public_safe(doc)
    out["cities"] = to_public_list_safe(await ContentRepository.find_related("cities", {**PUBLIC, "country_slug": slug}, sort=[("sort_order", 1)]))
    works = [public_portfolio_card(item) for item in await ContentRepository.find_related(
        "portfolio", {**PUBLIC, "country_slug": slug}, sort=[("sort_order", 1)]
    )]
    projects = [public_project_card(item) for item in await ContentRepository.find_related("projects", {**PUBLIC, "country_slug": slug}, sort=[("sort_order", 1)])]
    out["works"] = works + projects
    return out


@api_router.get("/cities")
async def list_cities(country: Optional[str] = None):
    q = {**PUBLIC}
    if country:
        q["country_slug"] = country
    docs = await ContentRepository.find_published("cities", q, sort=[("sort_order", 1)])
    out = to_public_list_safe(docs)
    countries = {c["slug"]: c for c in to_public_list_safe(await ContentRepository.find_published("countries"))}
    for city in out:
        cc = countries.get(city["country_slug"], {})
        city["country_name_ar"] = cc.get("name_ar", "")
        city["country_name_en"] = cc.get("name_en", "")
        city["works_count"] = (await ContentRepository.count("portfolio", {**PUBLIC, "city_slug": city["slug"]}) +
                               await ContentRepository.count("projects", {**PUBLIC, "city_slug": city["slug"]}))
    return out


@api_router.get("/cities/{slug}")
async def get_city(slug: str):
    doc = await ContentRepository.find_by_slug("cities", slug)
    if not doc:
        raise HTTPException(404, "City not found")
    out = to_public_safe(doc)
    country = await ContentRepository.find_by_slug("countries", out["country_slug"])
    out["country_name_ar"] = country["name_ar"] if country else ""
    out["country_name_en"] = country["name_en"] if country else ""
    works = [public_portfolio_card(item) for item in await ContentRepository.find_related(
        "portfolio", {**PUBLIC, "city_slug": slug}, sort=[("sort_order", 1)]
    )]
    projects = [public_project_card(item) for item in await ContentRepository.find_related("projects", {**PUBLIC, "city_slug": slug}, sort=[("sort_order", 1)])]
    out["works"] = works + projects
    return out


@api_router.get("/portfolio")
async def list_portfolio(country: Optional[str] = None, city: Optional[str] = None,
                         type: Optional[str] = None, search: Optional[str] = None,
                         featured: Optional[bool] = None, limit: Optional[int] = None):
    q = dict(PUBLIC)
    if country:
        q["country_slug"] = country
    if city:
        q["city_slug"] = city
    if type:
        q["type"] = type
    if featured is not None:
        q["featured"] = featured
    if search:
        import re
        safe_search = re.escape(search[:100])
        q["$or"] = [
            {"title_ar": {"$regex": safe_search, "$options": "i"}},
            {"title_en": {"$regex": safe_search, "$options": "i"}},
            {"desc_ar": {"$regex": safe_search, "$options": "i"}},
            {"desc_en": {"$regex": safe_search, "$options": "i"}},
        ]
    safe_limit = max(1, min(int(limit), 100)) if limit is not None else None
    docs = await ContentRepository.find_related("portfolio", q, sort=[("featured", -1), ("sort_order", 1)], limit=safe_limit)
    return [strip_private_storage_metadata(normalize_media_document(to_public(d), public=True)) for d in docs]


@api_router.get("/portfolio/{slug}")
async def get_portfolio_item(slug: str):
    doc = await ContentRepository.find_by_slug("portfolio", slug)
    if not doc:
        raise HTTPException(404, "Portfolio item not found")
    out = strip_private_storage_metadata(normalize_media_document(to_public(doc), public=True))
    city = await ContentRepository.find_by_slug("cities", out.get("city_slug"))
    country = await ContentRepository.find_by_slug("countries", out.get("country_slug"))
    out["city_name_ar"] = city["name_ar"] if city else ""
    out["city_name_en"] = city["name_en"] if city else ""
    out["country_name_ar"] = country["name_ar"] if country else ""
    out["country_name_en"] = country["name_en"] if country else ""
    out["related"] = [public_portfolio_card(item) for item in await ContentRepository.find_related(
        "portfolio", {**PUBLIC, "city_slug": out.get("city_slug"), "slug": {"$ne": slug}},
        sort=[("sort_order", 1)], limit=3,
    )]
    return out


@api_router.get("/services")
async def list_services():
    docs = await ContentRepository.find_published("services", sort=[("sort_order", 1)])
    return to_public_list_safe(docs)


@api_router.get("/projects")
async def list_projects():
    docs = await ContentRepository.find_published("projects", sort=[("sort_order", 1)])
    out = [strip_private_storage_metadata(normalize_media_document(to_public(d), public=True)) for d in docs]
    cities = {c["slug"]: c for c in to_public_list_safe(await ContentRepository.find_published("cities"))}
    for pr in out:
        pr.setdefault("gallery", [])
        pr.setdefault("videos", [])
        cc = cities.get(pr.get("city_slug", ""), {})
        pr["city_name_ar"] = cc.get("name_ar", "")
        pr["city_name_en"] = cc.get("name_en", "")
    return out


@api_router.get("/projects/{slug}")
async def get_project(slug: str):
    doc = await ContentRepository.find_by_slug("projects", slug)
    if not doc:
        raise HTTPException(404, "Project not found")
    out = strip_private_storage_metadata(normalize_media_document(to_public(doc), public=True))
    out.setdefault("gallery", [])
    out.setdefault("videos", [])
    city = await ContentRepository.find_by_slug("cities", out.get("city_slug"))
    country = await ContentRepository.find_by_slug("countries", out.get("country_slug"))
    out["city_name_ar"] = city.get("name_ar", "") if city else ""
    out["city_name_en"] = city.get("name_en", "") if city else ""
    out["country_name_ar"] = country.get("name_ar", "") if country else ""
    out["country_name_en"] = country.get("name_en", "") if country else ""
    return out


@api_router.get("/pages/{slug}")
async def get_page(slug: str):
    doc = await ContentRepository.find_by_slug("pages", slug, published=True)
    if not doc:
        raise HTTPException(404, "Page not found")
    public_doc = normalize_gallery_images(to_public_safe(doc), public=True)
    return strip_private_storage_metadata(public_doc)


