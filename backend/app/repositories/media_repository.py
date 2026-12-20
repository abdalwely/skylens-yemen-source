"""Persistence operations for media-bearing content records and library queries."""
from ..core.database import db
from ..core.constants import COLLECTIONS

class MediaRepository:
    @staticmethod
    def collection(resource: str):
        name = COLLECTIONS.get(resource)
        return db[name] if name else None

    @staticmethod
    async def find_item(resource: str, document_id):
        collection = MediaRepository.collection(resource)
        return await collection.find_one({"_id": document_id}) if collection is not None else None

    @staticmethod
    async def update_item(resource: str, document_id, changes: dict):
        collection = MediaRepository.collection(resource)
        if collection is None:
            raise KeyError(resource)
        return await collection.update_one({"_id": document_id}, {"$set": changes})

    @staticmethod
    async def list_all(resource: str):
        collection = MediaRepository.collection(resource)
        if collection is None:
            raise KeyError(resource)
        return await collection.find({}).to_list(None)

    @staticmethod
    async def count(resource: str, query: dict):
        collection = MediaRepository.collection(resource)
        if collection is None:
            raise KeyError(resource)
        return await collection.count_documents(query)

    @staticmethod
    async def latest_works(limit: int = 5):
        return await db.portfolio_items.find({}).sort("created_at", -1).limit(limit).to_list(None)

    @staticmethod
    async def remove_media_item(resource: str, document_id, media_id: str, updated_at: str):
        collection = MediaRepository.collection(resource)
        if collection is None:
            raise KeyError(resource)
        return await collection.update_one({"_id": document_id}, {"$pull": {"media": {"id": media_id}}, "$set": {"updated_at": updated_at}})
