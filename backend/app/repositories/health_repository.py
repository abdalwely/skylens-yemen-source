"""Database readiness probe."""
from ..core.database import db


class HealthRepository:
    @staticmethod
    async def ping() -> None:
        await db.command("ping")
