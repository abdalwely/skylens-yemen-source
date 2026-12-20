"""Compatibility exports for the modular application architecture.

New code should import from core, repositories, schemas and services directly.
"""
from .core.application import app, api_router, logger
from .core.database import client, db
from .core.constants import PUBLIC, SEED_KEY, COLLECTIONS, CONTENT_COLLECTIONS
from .models.base import PyObjectId, BaseDocument, coerce_oid
from .utils.serialization import now, to_public, to_public_list, to_public_safe, to_public_list_safe

ROOT_DIR = __import__("pathlib").Path(__file__).resolve().parents[1]
