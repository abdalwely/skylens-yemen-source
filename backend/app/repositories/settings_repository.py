"""Persistence operations for the singleton site settings document."""
from ..core.database import db

class SettingsRepository:
    @staticmethod
    async def get_main():
        return await db.site_settings.find_one({"key": "main"})

    @staticmethod
    async def upsert_main(changes: dict):
        await db.site_settings.update_one({"key": "main"}, {"$set": changes}, upsert=True)
        return await db.site_settings.find_one({"key": "main"})
