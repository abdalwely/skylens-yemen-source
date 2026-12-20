"""MongoDB client and database lifecycle."""
from motor.motor_asyncio import AsyncIOMotorClient
from .config import MONGO_URL, DB_NAME

client = AsyncIOMotorClient(MONGO_URL, tz_aware=True)
db = client[DB_NAME]

async def close_database() -> None:
    client.close()
