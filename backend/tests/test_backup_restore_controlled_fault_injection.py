"""Tests for the opt-in, non-HTTP controlled restore fault injector."""
import ast
import os
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
FAULT_SOURCE = BACKEND / "app/services/backup_engine/fault_injection.py"
RESTORE_SOURCE = BACKEND / "app/services/backup_engine/restore.py"


class Logger:
    def __init__(self):
        self.warnings = []
    def warning(self, *args):
        self.warnings.append(args)


def load_fault_functions():
    tree = ast.parse(FAULT_SOURCE.read_text(encoding="utf-8"))
    nodes = [node for node in tree.body if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))]
    module = ast.Module(body=nodes, type_ignores=[])
    namespace = {"os": os, "logger": Logger(), "_triggered": set(), "_media_rollback_count": 0}
    exec(compile(module, str(FAULT_SOURCE), "exec"), namespace)
    return namespace


def test_fault_injection_is_disabled_by_default(monkeypatch):
    monkeypatch.delenv("SKYLENS_BACKUP_TEST_MODE", raising=False)
    monkeypatch.delenv("SKYLENS_BACKUP_FAULTS", raising=False)
    ns = load_fault_functions()
    ns["inject_restore_fault"]("db_after_delete", target="projects")
    assert ns["fault_injection_status"]()["enabled"] is False


def test_fault_injection_rejects_production(monkeypatch):
    monkeypatch.setenv("SKYLENS_BACKUP_TEST_MODE", "1")
    monkeypatch.setenv("SKYLENS_BACKUP_FAULTS", "db_after_delete:projects")
    monkeypatch.setenv("APP_ENV", "production")
    ns = load_fault_functions()
    try:
        ns["inject_restore_fault"]("db_after_delete", target="projects")
        assert False, "production must reject fault injection"
    except RuntimeError as exc:
        assert "forbidden in production" in str(exc)


def test_database_fault_is_one_shot_and_targeted(monkeypatch):
    monkeypatch.setenv("SKYLENS_BACKUP_TEST_MODE", "1")
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("SKYLENS_BACKUP_FAULTS", "db_after_delete:projects")
    ns = load_fault_functions()
    ns["inject_restore_fault"]("db_after_delete", target="cities")
    try:
        ns["inject_restore_fault"]("db_after_delete", target="projects")
        assert False, "configured fault should fire"
    except RuntimeError as exc:
        assert "db_after_delete:projects" in str(exc)
    ns["inject_restore_fault"]("db_after_delete", target="projects")


def test_media_upload_fault_uses_one_based_index(monkeypatch):
    monkeypatch.setenv("SKYLENS_BACKUP_TEST_MODE", "1")
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("SKYLENS_BACKUP_FAULTS", "media_upload_at:6")
    ns = load_fault_functions()
    for index in range(1, 6):
        ns["inject_restore_fault"]("media_upload", index=index)
    try:
        ns["inject_restore_fault"]("media_upload", index=6)
        assert False, "configured media fault should fire at item 6"
    except RuntimeError as exc:
        assert "media_upload_at:6" in str(exc)


def test_restore_wires_faults_after_database_delete_and_before_media_upload():
    source = RESTORE_SOURCE.read_text(encoding="utf-8")
    assert 'inject_restore_fault("media_upload", target=object_path, index=media_index)' in source
    assert 'inject_restore_fault("db_after_delete", target=collection_name, index=collection_index)' in source
    assert 'inject_restore_fault("media_rollback", target=old_path, index=rollback_index)' in source
    assert 'recovery_checkpoint="rollback_completed_after_failure"' in source
