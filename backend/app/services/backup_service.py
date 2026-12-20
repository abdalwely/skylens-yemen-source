"""Backward-compatible public facade for the independent backup subsystem.

HTTP routes and existing integrations should import this module; implementation
responsibilities live in ``backup_engine`` modules.
"""
from .backup_engine.common import BACKUP_DIR, BACKUP_COLLECTIONS, BACKUP_BUCKET
from .backup_engine.storage import (
    backup_storage_config, ensure_backup_bucket_private, backup_storage_request,
    upload_backup_cloud, download_backup_cloud, media_storage_request,
    list_preview_media_objects, _safe_archive_media_path, download_preview_media,
    upload_preview_media,
)
from .backup_engine.validation import validate_backup_payload, validate_zip_archive
from .backup_engine.database import restore_backup_payload, _collect_database_snapshot, create_legacy_json_backup
from .backup_engine.archive import create_backup_archive
from .backup_engine.catalog import (
    list_backup_archives, read_backup_archive_with_source, read_backup_archive,
    validate_backup_archive, delete_backup_archive,
)
from .backup_engine.restore import restore_zip_backup, restore_backup_archive, restore_uploaded_backup

__all__ = [
    "create_backup_archive", "create_legacy_json_backup", "list_backup_archives",
    "read_backup_archive", "restore_backup_archive", "restore_uploaded_backup",
    "delete_backup_archive", "validate_backup_archive", "BACKUP_DIR",
]
