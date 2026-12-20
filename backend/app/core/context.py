"""Compatibility bridge for legacy imports; new modules use focused imports."""
from .config import BACKEND_DIR, PROJECT_DIR, MONGO_URL, DB_NAME
from .database import client, db
from .application import app, api_router, logger
from .constants import PUBLIC, SEED_KEY, COLLECTIONS, CONTENT_COLLECTIONS
from ..models.base import PyObjectId, BaseDocument, coerce_oid
from ..utils.serialization import now, to_public, to_public_list, to_public_safe, to_public_list_safe

ROOT_DIR = BACKEND_DIR
