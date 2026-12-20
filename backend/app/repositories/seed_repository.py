"""Persistence operations used by initial and demo-content seeding."""
from ..core.database import db

class SeedRepository:
    @staticmethod
    async def ensure_main_settings(document: dict):
        if not await db.site_settings.find_one({"key": "main"}):
            await db.site_settings.insert_one(document)

    @staticmethod
    async def insert_missing_by_slug(collection_name: str, documents: list):
        collection = db[collection_name]
        existing_slugs = set(await collection.distinct("slug"))
        missing = []
        for document in documents:
            slug = document.get("slug")
            if not slug or slug in existing_slugs:
                continue
            missing.append(document)
            existing_slugs.add(slug)
        if missing:
            await collection.insert_many(missing)
        return len(missing)

    @staticmethod
    async def update_seed_metadata(key: str, metadata: dict):
        await db.seed_meta.update_one({"key": key}, {"$set": metadata}, upsert=True)

    @staticmethod
    async def has_seed_metadata(key: str):
        return await db.seed_meta.find_one({"key": key}) is not None

    @staticmethod
    async def create_seed_metadata(document: dict):
        await db.seed_meta.insert_one(document)
