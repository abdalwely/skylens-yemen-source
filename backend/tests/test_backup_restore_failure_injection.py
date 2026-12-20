"""Stage 5.4 deterministic failure-injection tests without live MongoDB/Supabase."""
import ast
import asyncio
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent


class FakeCollection:
    def __init__(self, docs=None, fail_delete=False, fail_insert=False):
        self.docs = list(docs or [])
        self.fail_delete = fail_delete
        self.fail_insert = fail_insert

    async def delete_many(self, _query):
        if self.fail_delete:
            raise RuntimeError("injected delete failure")
        self.docs.clear()

    async def insert_many(self, docs, ordered=True):
        if self.fail_insert:
            raise RuntimeError("injected insert failure")
        self.docs.extend(list(docs))


class FakeDB(dict):
    def __getitem__(self, key):
        if key not in self:
            self[key] = FakeCollection()
        return super().__getitem__(key)

    def __getattr__(self, key):
        if key.startswith("_"):
            raise AttributeError(key)
        return self[key]


class FakeLogger:
    def __init__(self):
        self.errors = []

    def critical(self, *args):
        self.errors.append(args)


def load_async_function(path, function_name, namespace):
    tree = ast.parse(path.read_text(encoding="utf-8"))
    node = next(n for n in tree.body if isinstance(n, ast.AsyncFunctionDef) and n.name == function_name)
    module = ast.Module(body=[node], type_ignores=[])
    exec(compile(module, str(path), "exec"), namespace)
    return namespace[function_name]


def test_database_rollback_restores_snapshot_after_injected_failure():
    namespace = {"db": FakeDB(), "logger": FakeLogger()}
    rollback = load_async_function(BACKEND / "app/services/backup_engine/database.py", "_rollback_database_snapshot", namespace)
    namespace["db"]["cities"] = FakeCollection([{"_id": "old-city"}])
    namespace["db"]["login_attempts"] = FakeCollection([{"_id": "attempt"}])
    errors = asyncio.run(rollback({"cities": [{"_id": "old-city"}]}, [{"_id": "attempt"}]))
    assert errors == []
    assert namespace["db"]["cities"].docs == [{"_id": "old-city"}]
    assert namespace["db"]["login_attempts"].docs == [{"_id": "attempt"}]


def test_database_rollback_reports_injected_rollback_failure():
    namespace = {"db": FakeDB(), "logger": FakeLogger()}
    rollback = load_async_function(BACKEND / "app/services/backup_engine/database.py", "_rollback_database_snapshot", namespace)
    namespace["db"]["cities"] = FakeCollection([{"_id": "old-city"}], fail_delete=True)
    errors = asyncio.run(rollback({"cities": [{"_id": "old-city"}]}, []))
    assert errors == ["cities"]


def test_zip_rollback_restores_existing_media_and_tracks_new_orphans():
    class FakeHTTPException(Exception):
        pass

    uploaded = []
    metadata = []

    async def upload(path, content):
        uploaded.append((path, content))

    async def record(**fields):
        metadata.append(fields)

    namespace = {
        "db": FakeDB(), "logger": FakeLogger(), "upload_preview_media": upload,
        "record_job_metadata": record,
        "inject_restore_fault": lambda *args, **kwargs: None,
    }
    rollback = load_async_function(BACKEND / "app/services/backup_engine/restore.py", "_rollback_zip_restore", namespace)
    errors, orphans = asyncio.run(rollback(
        {"cities": [{"_id": "old"}]}, [],
        ["media/existing.jpg", "media/new.jpg"],
        {"media/existing.jpg": b"old-bytes"}, False,
    ))
    assert errors == []
    assert orphans == ["media/new.jpg"]
    assert uploaded == [("media/existing.jpg", b"old-bytes")]
    assert metadata[-1]["media_orphan_candidates"] == ["media/new.jpg"]


def test_zip_rollback_reports_media_restore_failure():
    async def upload(_path, _content):
        raise RuntimeError("injected media rollback failure")

    async def record(**_fields):
        return None

    namespace = {"db": FakeDB(), "logger": FakeLogger(), "upload_preview_media": upload,
                 "record_job_metadata": record, "inject_restore_fault": lambda *args, **kwargs: None}
    rollback = load_async_function(BACKEND / "app/services/backup_engine/restore.py", "_rollback_zip_restore", namespace)
    errors, _ = asyncio.run(rollback({}, [], ["media/existing.jpg"], {"media/existing.jpg": b"old"}, False))
    assert errors == ["media:media/existing.jpg"]


def test_zip_and_json_restore_explicitly_rollback_on_task_cancellation():
    restore_source = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    database_source = (BACKEND / "app/services/backup_engine/database.py").read_text(encoding="utf-8")
    assert "except asyncio.CancelledError as cancel_exc:" in restore_source
    assert "_rollback_zip_restore(" in restore_source
    assert 'recovery_checkpoint="rollback_completed_after_cancellation"' in restore_source
    assert "except asyncio.CancelledError as cancel_exc:" in database_source
    assert "_rollback_database_snapshot(snapshot, login_attempts_snapshot)" in database_source
    assert 'recovery_checkpoint="rollback_incomplete"' in database_source


def test_incomplete_rollback_uses_recovery_required_error_contract():
    restore_source = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    database_source = (BACKEND / "app/services/backup_engine/database.py").read_text(encoding="utf-8")
    assert "تعذر إكمال التراجع" in restore_source
    assert "تعذر إكمال التراجع" in database_source
    jobs_source = (BACKEND / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    assert 'exc.status_code >= 500 and "تعذر إكمال التراجع" in str(exc.detail)' in jobs_source
