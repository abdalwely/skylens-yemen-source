"""Shared configuration and dependencies for the backup subsystem."""
import os, re, hashlib, copy, secrets, io, zipfile, stat, posixpath, mimetypes, asyncio, time
from pathlib import Path
from urllib.parse import quote
from bson import ObjectId, json_util
from uuid import uuid4
import httpx
from fastapi import HTTPException
from ...core.config import BACKEND_DIR
from ...core.database import db
from ...core.application import logger
from ...utils.serialization import now
from ..media_service import storage_config, valid_file_signature, collect_public_storage_refs

# Local development uses backend/backups; serverless deployments use writable /tmp.
BACKUP_DIR = Path("/tmp/skylens-backups") if os.environ.get("VERCEL") else BACKEND_DIR / "backups"
BACKUP_DIR.mkdir(parents=True, exist_ok=True)
if os.name != "nt":
    BACKUP_DIR.chmod(0o700)

BACKUP_COLLECTIONS = {
    "countries": "countries", "cities": "cities", "portfolio_items": "portfolio_items",
    "services": "services", "projects": "projects", "page_contents": "page_contents",
    "site_settings": "site_settings", "admin_profiles": "admin_profiles", "seed_meta": "seed_meta",
}
BACKUP_BUCKET_ENV = "SUPABASE_BACKUPS_BUCKET"
BACKUP_BUCKET = "skylens-backups"
