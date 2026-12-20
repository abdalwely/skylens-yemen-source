"""Admin-side collection persistence operations."""
from ..core.database import db
from ..core.constants import COLLECTIONS

class AdminRepository:
    @staticmethod
    def collection(resource: str):
        name = COLLECTIONS.get(resource)
        return db[name] if name else None

    @staticmethod
    async def list(resource: str):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.find({}).sort([("sort_order", 1), ("created_at", 1)]).to_list(None)

    @staticmethod
    async def list_page(resource: str, query: dict, skip: int, limit: int):
        collection = AdminRepository.collection(resource)
        if collection is None:
            raise KeyError(resource)
        return await collection.find(query).sort([("sort_order", 1), ("created_at", 1), ("_id", 1)]).skip(skip).limit(limit).to_list(limit)

    @staticmethod
    async def count(resource: str, query: dict):
        collection = AdminRepository.collection(resource)
        if collection is None:
            raise KeyError(resource)
        return await collection.count_documents(query)

    @staticmethod
    async def find_by_slug(resource: str, slug: str):
        collection = AdminRepository.collection(resource)
        return await collection.find_one({"slug": slug}) if collection is not None else None

    @staticmethod
    async def find_by_id(resource: str, document_id):
        collection = AdminRepository.collection(resource)
        return await collection.find_one({"_id": document_id}) if collection is not None else None

    @staticmethod
    async def insert(resource: str, document: dict):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        result = await collection.insert_one(document)
        return await collection.find_one({"_id": result.inserted_id})

    @staticmethod
    async def update(resource: str, document_id, changes: dict):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.update_one({"_id": document_id}, {"$set": changes})

    @staticmethod
    async def delete(resource: str, document_id):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.delete_one({"_id": document_id})

    @staticmethod
    async def bulk_update(resource: str, ids: list, hidden: bool):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.update_many({"_id": {"$in": ids}}, {"$set": {"is_hidden": hidden}})

    @staticmethod
    async def bulk_delete_demo(resource: str, ids: list):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.delete_many({"_id": {"$in": ids}, "is_demo": True})

    @staticmethod
    async def list_demo_items(resource: str):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.find({"is_demo": True}).to_list(None)

    @staticmethod
    async def set_demo_visibility(resource: str, hidden: bool):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        query = {"is_demo": True, "is_hidden": {"$ne": True}} if hidden else {"is_demo": True, "is_hidden": True}
        return await collection.update_many(query, {"$set": {"is_hidden": hidden}})

    @staticmethod
    async def delete_all_demo(resource: str):
        collection = AdminRepository.collection(resource)
        if collection is None: raise KeyError(resource)
        return await collection.delete_many({"is_demo": True})

    @staticmethod
    async def restore_demo_documents(collection_name: str, documents: list):
        collection = db[collection_name]
        existing = await collection.distinct("slug")
        missing = [document for document in documents if document.get("slug") not in existing]
        if missing:
            await collection.insert_many(missing)
        return len(missing)
