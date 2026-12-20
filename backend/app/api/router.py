"""Single source of truth for API route registration."""
from .routes import auth, lifecycle, public, media, backups, users, admin  # noqa: F401
from ..core.application import api_router

router = api_router
