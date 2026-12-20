"""Backward-compatible ASGI entry point. Existing `server:app` deployments keep working."""
from app.main import app

__all__ = ["app"]
