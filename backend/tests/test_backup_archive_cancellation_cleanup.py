"""Regression tests for temporary ZIP cleanup when a backup job is cancelled."""
import ast
import asyncio
import hashlib
import json
import os
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID


BACKEND = Path(__file__).resolve().parents[1]
ARCHIVE_SOURCE = BACKEND / "app/services/backup_engine/archive.py"


class FakeLogger:
    def __init__(self):
        self.errors = []

    def info(self, *args, **kwargs):
        pass

    def warning(self, *args, **kwargs):
        pass

    def error(self, *args, **kwargs):
        self.errors.append(args)


def load_create_backup_archive(namespace):
    tree = ast.parse(ARCHIVE_SOURCE.read_text(encoding="utf-8"))
    node = next(
        item for item in tree.body
        if isinstance(item, ast.AsyncFunctionDef) and item.name == "create_backup_archive"
    )
    module = ast.Module(body=[node], type_ignores=[])
    exec(compile(module, str(ARCHIVE_SOURCE), "exec"), namespace)
    return namespace["create_backup_archive"]


def make_namespace(backup_dir, *, cancel_download=False, cancel_upload=False, fail_cloud=False, metadata=None):
    async def collect_snapshot():
        return {"countries": []}

    async def list_media():
        return ["media/test.jpg"] if cancel_download else []

    async def download_media(_path):
        raise asyncio.CancelledError()

    async def upload_cloud(_path):
        if cancel_upload:
            raise asyncio.CancelledError()
        if fail_cloud:
            raise RuntimeError("simulated cloud upload failure")

    async def record_metadata(**fields):
        metadata.append(fields)

    fixed_now = datetime(2026, 12, 18, tzinfo=timezone.utc)
    logger = FakeLogger()
    namespace = {
        "asyncio": asyncio,
        "time": time,
        "os": os,
        "Path": Path,
        "zipfile": zipfile,
        "hashlib": hashlib,
        "json_util": type("JsonUtil", (), {
            "CANONICAL_JSON_OPTIONS": None,
            "dumps": staticmethod(lambda value, **kwargs: json.dumps(value, default=str, **{k: v for k, v in kwargs.items() if k in {"ensure_ascii", "sort_keys"}})),
        })(),
        "uuid4": lambda: UUID("12345678-1234-5678-1234-567812345678"),
        "now": lambda: fixed_now,
        "BACKUP_DIR": Path(backup_dir),
        "BACKUP_BUCKET": "skylens-backups",
        "HTTPException": type("HTTPException", (Exception,), {"__init__": lambda self, status_code, detail: Exception.__init__(self, detail)}),
        "report_progress": lambda *args, **kwargs: None,
        "record_job_metadata": record_metadata,
        "_collect_database_snapshot": collect_snapshot,
        "validate_backup_payload": lambda payload: payload,
        "list_preview_media_objects": list_media,
        "collect_public_storage_refs": lambda _document: set(),
        "download_preview_media": download_media,
        "upload_backup_cloud": upload_cloud,
        "valid_file_signature": lambda _ext, _content: True,
        "logger": logger,
    }
    return namespace, logger


def test_cancelled_backup_removes_partial_zip_from_pending(tmp_path):
    metadata = []
    namespace, _logger = make_namespace(tmp_path, cancel_download=True, metadata=metadata)
    create = load_create_backup_archive(namespace)

    try:
        asyncio.run(create())
        assert False, "backup should propagate task cancellation"
    except asyncio.CancelledError:
        pass

    pending = tmp_path / ".pending"
    assert pending.exists()
    assert list(pending.iterdir()) == []
    assert metadata and metadata[0]["file"].startswith("backup-")


def test_local_fallback_archive_is_preserved_after_success(tmp_path, monkeypatch):
    metadata = []
    namespace, _logger = make_namespace(tmp_path, fail_cloud=True, metadata=metadata)
    monkeypatch.delenv("VERCEL", raising=False)
    create = load_create_backup_archive(namespace)

    result = asyncio.run(create())

    assert result["ok"] is True
    assert result["storage"] == "local"
    assert (tmp_path / result["file"]).is_file()
    assert list((tmp_path / ".pending").iterdir()) == []


def test_cancel_during_cloud_upload_retains_complete_pending_zip_for_reconciliation(tmp_path):
    metadata = []
    namespace, _logger = make_namespace(tmp_path, cancel_upload=True, metadata=metadata)
    create = load_create_backup_archive(namespace)

    try:
        asyncio.run(create())
        assert False, "backup should propagate task cancellation"
    except asyncio.CancelledError:
        pass

    pending_files = list((tmp_path / ".pending").glob("*.zip"))
    assert len(pending_files) == 1
    assert pending_files[0].stat().st_size > 0
    assert metadata and metadata[0]["file"] == pending_files[0].name
