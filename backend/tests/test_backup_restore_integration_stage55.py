"""Stage 5.5 orchestration integration tests using deterministic async Mongo fakes.

These execute the real restore_backup_payload coroutine extracted from database.py,
while replacing only infrastructure adapters (Mongo collections and job metadata).
They do not contact MongoDB Atlas or Supabase.
"""
import ast
import asyncio
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
SOURCE = BACKEND / "app/services/backup_engine/database.py"


class Cursor:
    def __init__(self, docs): self.docs = list(docs)
    async def to_list(self, _length): return list(self.docs)


class Collection:
    def __init__(self, docs=None, fail_insert_once=False):
        self.docs = list(docs or [])
        self.fail_insert_once = fail_insert_once
    def find(self, _query): return Cursor(self.docs)
    async def delete_many(self, _query): self.docs.clear()
    async def insert_many(self, docs, ordered=True):
        if self.fail_insert_once:
            self.fail_insert_once = False
            raise RuntimeError("injected target insert failure")
        self.docs.extend(list(docs))


class Database(dict):
    def __getitem__(self, key):
        if key not in self: self[key] = Collection()
        return super().__getitem__(key)
    def __getattr__(self, key):
        if key.startswith("_"): raise AttributeError(key)
        return self[key]


class HTTPException(Exception):
    def __init__(self, status_code, detail):
        self.status_code, self.detail = status_code, detail
        super().__init__(detail)


def load_restore(namespace):
    tree = ast.parse(SOURCE.read_text(encoding="utf-8"))
    nodes = [n for n in tree.body if isinstance(n, ast.AsyncFunctionDef) and n.name in {"restore_backup_payload", "_rollback_database_snapshot"}]
    module = ast.Module(body=nodes, type_ignores=[])
    exec(compile(module, str(SOURCE), "exec"), namespace)
    return namespace["restore_backup_payload"]


def setup_restore(monkeypatch=None, fail_target=None, cancel_target=None, fail_rollback=False):
    names = ["countries", "cities", "portfolio_items", "services", "projects", "page_contents", "site_settings", "seed_meta"]
    db = Database({name: Collection([{"_id": f"old-{name}"}]) for name in names})
    db["admin_profiles"] = Collection([{"_id": "admin-keep"}])
    db["login_attempts"] = Collection([{"_id": "attempt-old"}])
    original_delete = Collection.delete_many
    state = {"restoring": True}
    for name in names:
        collection = db[name]
        original_insert = collection.insert_many
        async def insert(docs, ordered=True, _name=name, _original=original_insert):
            if _name == fail_target and state["restoring"]:
                state["restoring"] = False
                raise RuntimeError("injected restore failure")
            return await _original(docs, ordered=ordered)
        collection.insert_many = insert
        if fail_rollback and name == fail_target:
            async def delete(_query, _name=name):
                if not state["restoring"]:
                    raise RuntimeError("injected rollback failure")
                db[_name].docs.clear()
            collection.delete_many = delete
    if cancel_target:
        collection = db[cancel_target]
        original = collection.insert_many
        async def cancel_insert(docs, ordered=True):
            if state["restoring"]:
                state["restoring"] = False
                raise asyncio.CancelledError()
            return await original(docs, ordered=ordered)
        collection.insert_many = cancel_insert
    metadata = []
    progress = []
    namespace = {
        "asyncio": asyncio, "db": db, "BACKUP_COLLECTIONS": {n:n for n in names + ["admin_profiles"]},
        "validate_backup_payload": lambda payload: payload,
        "report_progress": lambda *args, **kwargs: progress.append((args, kwargs)),
        "record_job_metadata": _metadata_factory(metadata),
        "HTTPException": HTTPException, "logger": type("Logger", (), {"critical": lambda *a, **k: None})(),
    }
    return load_restore(namespace), db, metadata, names


def _metadata_factory(items):
    async def record(**fields): items.append(fields)
    return record


def payload_for(names):
    return {name: [{"_id": f"new-{name}"}] for name in names}


def test_restore_orchestration_replaces_collections_and_preserves_admin():
    restore, db, _metadata, names = setup_restore()
    report = asyncio.run(restore(payload_for(names)))
    assert report == {name: 1 for name in names}
    assert all(db[name].docs == [{"_id": f"new-{name}"}] for name in names)
    assert db["admin_profiles"].docs == [{"_id": "admin-keep"}]
    assert db["login_attempts"].docs == []


def test_restore_orchestration_rolls_back_after_target_insert_failure():
    restore, db, metadata, names = setup_restore(fail_target="projects")
    try:
        asyncio.run(restore(payload_for(names)))
        assert False, "restore should fail"
    except HTTPException as exc:
        assert exc.status_code == 500
        assert "تمت إعادة البيانات السابقة" in exc.detail
    assert all(db[name].docs == [{"_id": f"old-{name}"}] for name in names)
    assert db["login_attempts"].docs == [{"_id": "attempt-old"}]


def test_restore_orchestration_rolls_back_after_cancellation():
    restore, db, metadata, names = setup_restore(cancel_target="projects")
    try:
        asyncio.run(restore(payload_for(names)))
        assert False, "restore should propagate cancellation"
    except asyncio.CancelledError:
        pass
    assert all(db[name].docs == [{"_id": f"old-{name}"}] for name in names)
    assert db["login_attempts"].docs == [{"_id": "attempt-old"}]
    assert metadata[-1]["recovery_checkpoint"] == "rollback_completed_after_cancellation"


def test_restore_orchestration_marks_incomplete_rollback():
    restore, db, metadata, names = setup_restore(fail_target="projects", fail_rollback=True)
    try:
        asyncio.run(restore(payload_for(names)))
        assert False, "restore should report incomplete rollback"
    except HTTPException as exc:
        assert exc.status_code == 500
        assert "تعذر إكمال التراجع" in exc.detail
    assert metadata[-1]["recovery_checkpoint"] == "rollback_incomplete"
