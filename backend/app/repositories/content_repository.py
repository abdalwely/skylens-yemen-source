"""Database access for public content collections."""
from typing import Optional
from ..core.database import db
from ..core.constants import PUBLIC, COLLECTIONS

class ContentRepository:
    @staticmethod
    def collection(resource: str):
        name = COLLECTIONS.get(resource, resource)
        return db[name]

    @staticmethod
    async def find_published(resource: str, query: Optional[dict] = None, sort=None, limit=None):
        collection = ContentRepository.collection(resource)
        criteria = {**PUBLIC, **(query or {})}
        cursor = collection.find(criteria)
        if sort:
            cursor = cursor.sort(sort)
        if limit:
            cursor = cursor.limit(limit)
        return await cursor.to_list(None if limit is None else limit)

    @staticmethod
    async def find_by_slug(resource: str, slug: str, published: bool = True):
        criteria = {"slug": slug}
        if published:
            criteria.update(PUBLIC)
        return await ContentRepository.collection(resource).find_one(criteria)

    @staticmethod
    async def find_one(resource: str, query: dict):
        return await ContentRepository.collection(resource).find_one(query)

    @staticmethod
    async def count(resource: str, query: Optional[dict] = None):
        return await ContentRepository.collection(resource).count_documents(query or {})

    @staticmethod
    async def find_related(resource: str, query: dict, sort=None, limit=None):
        cursor = ContentRepository.collection(resource).find(query)
        if sort:
            cursor = cursor.sort(sort)
        if limit:
            cursor = cursor.limit(limit)
        return await cursor.to_list(None)
