"""Idempotent initial data and administrator seeding use-case."""
from ..utils.serialization import now
from ..seeds.demo_data import (
    DEMO_COUNTRIES, DEMO_CITIES, DEMO_PORTFOLIO, DEMO_SERVICES,
    DEMO_PROJECTS, DEMO_PAGES, DEMO_SETTINGS,
)
from ..core.constants import SEED_KEY
from ..core.application import logger
from ..repositories.seed_repository import SeedRepository

async def seed_demo_if_needed():
    timestamp = now().isoformat()
    await SeedRepository.ensure_main_settings({**DEMO_SETTINGS, "updated_at": timestamp})

    # A completed seed is a one-time bootstrap, not a reconciliation loop.
    # Deliberately deleted demo records must stay deleted after later restarts;
    # administrators can restore them explicitly from the Demo Manager.
    if await SeedRepository.has_seed_metadata(SEED_KEY):
        logger.info("Demo seed already completed; leaving existing content unchanged")
        return {"skipped": True, "reason": "already_seeded"}
    city_country = {city["slug"]: city["country_slug"] for city in DEMO_CITIES}
    seed_plan = {
        "countries": ("countries", DEMO_COUNTRIES),
        "cities": ("cities", DEMO_CITIES),
        "portfolio_items": ("portfolio_items", [
            {**item, "country_slug": city_country.get(item.get("city_slug"), "")}
            for item in DEMO_PORTFOLIO
        ]),
        "services": ("services", DEMO_SERVICES),
        "projects": ("projects", DEMO_PROJECTS),
        "page_contents": ("page_contents", DEMO_PAGES),
    }
    report = {}
    for name, (collection_name, seed_documents) in seed_plan.items():
        documents = [{**document, "created_at": timestamp} for document in seed_documents]
        report[name] = await SeedRepository.insert_missing_by_slug(collection_name, documents)
    await SeedRepository.update_seed_metadata(SEED_KEY, {
        "seeded_at": timestamp,
        "completed": True,
        "counts": {
            "countries": len(DEMO_COUNTRIES), "cities": len(DEMO_CITIES),
            "portfolio": len(DEMO_PORTFOLIO), "services": len(DEMO_SERVICES),
            "projects": len(DEMO_PROJECTS), "pages": len(DEMO_PAGES),
        },
    })
    logger.info("Demo seed check complete: %s", report)
