"""Shared collection names and publication filters."""
PUBLIC = {"published": True, "is_hidden": {"$ne": True}}
SEED_KEY = "demo_seed_v1"
COLLECTIONS = {
    "countries": "countries",
    "cities": "cities",
    "portfolio": "portfolio_items",
    "services": "services",
    "projects": "projects",
    "pages": "page_contents",
}
CONTENT_COLLECTIONS = list(COLLECTIONS.values())
