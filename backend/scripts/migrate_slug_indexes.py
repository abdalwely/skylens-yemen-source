"""Safely migrate existing content slug indexes to unique indexes.

Default mode is a dry run. --apply only drops existing non-unique single-field
slug indexes after confirming that the collection contains no duplicate slugs.
An existing non-partial unique index (sparse or non-sparse) is retained. Sparse
unique indexes enforce uniqueness for indexed slug values, not for documents
whose slug field is missing. No documents are updated or deleted.
"""
import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import MONGO_URL, DB_NAME

COLLECTIONS = ("countries", "cities", "portfolio_items", "services", "projects", "page_contents")

async def migrate_collection(collection, apply: bool) -> None:
    indexes = await collection.index_information()
    slug_indexes = [
        (name, info) for name, info in indexes.items()
        if info.get("key", []) == [("slug", 1)] and name != "_id_"
    ]
    valid_unique = [
        (name, info) for name, info in slug_indexes
        if info.get("unique") and not info.get("partialFilterExpression")
    ]
    if valid_unique:
        for name, info in valid_unique:
            coverage = "sparse unique" if info.get("sparse") else "non-sparse unique"
            print(f"{collection.name}: {coverage} slug index already exists ({name}); retained")
        return

    unsafe_options = []
    for name, info in slug_indexes:
        special = set(info) - {"key", "v", "ns", "name", "background", "unique", "sparse"}
        if info.get("unique"):
            special.add("existing_unique_index")
        if special:
            unsafe_options.append((name, sorted(special)))
    if unsafe_options:
        print(f"{collection.name}: BLOCKED — non-unique slug index has special options; manual review required: {unsafe_options}")
        return

    duplicates = await collection.aggregate([
        {"$match": {"slug": {"$exists": True, "$ne": None}}},
        {"$group": {"_id": "$slug", "count": {"$sum": 1}, "ids": {"$push": "$_id"}}},
        {"$match": {"count": {"$gt": 1}}},
        {"$limit": 20},
    ]).to_list(20)
    if duplicates:
        print(f"{collection.name}: BLOCKED — duplicate slugs found:")
        for item in duplicates:
            print(f"  {item['_id']}: {item['count']} records")
        return

    names = [name for name, _ in slug_indexes]
    print(f"{collection.name}: safe to replace non-unique indexes {names or '(none)'}")
    if not apply:
        return

    dropped = []
    try:
        for name, info in slug_indexes:
            await collection.drop_index(name)
            dropped.append((name, info))
        await collection.create_index("slug", unique=True, sparse=True, name="uniq_slug")
    except Exception:
        # If the replacement fails, restore every old non-unique slug index that
        # was removed so a failed migration does not silently remove indexing.
        for name, info in dropped:
            options = {key: info[key] for key in ("unique", "sparse") if key in info}
            try:
                await collection.create_index(info["key"], name=name, **options)
            except Exception as restore_error:
                print(f"{collection.name}: CRITICAL — could not restore old index {name}: {type(restore_error).__name__}")
        raise
    print(f"{collection.name}: unique slug index created")


async def main(apply: bool) -> None:
    client = AsyncIOMotorClient(MONGO_URL, tz_aware=True)
    try:
        database = client[DB_NAME]
        for name in COLLECTIONS:
            await migrate_collection(database[name], apply)
        if not apply:
            print("DRY RUN: no index changes were made. Re-run with --apply after reviewing the report.")
    finally:
        client.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Apply safe index replacements; default is dry-run")
    args = parser.parse_args()
    asyncio.run(main(args.apply))
