"""Opt-in, development-only fault injection for controlled restore testing.

This module deliberately exposes no HTTP endpoint. Faults are enabled only by
explicit process environment variables and are rejected on Vercel/production.
Restart the local backend between tests to reset one-shot counters.
"""
from __future__ import annotations

import os
from ...core.application import logger

_triggered: set[str] = set()
_media_rollback_count = 0


def _faults() -> list[str]:
    enabled = os.environ.get("SKYLENS_BACKUP_TEST_MODE", "").strip() == "1"
    if not enabled:
        return []
    environment = (
        os.environ.get("APP_ENV") or os.environ.get("ENVIRONMENT") or ""
    ).strip().lower()
    if os.environ.get("VERCEL") or environment in {"prod", "production"}:
        raise RuntimeError("Backup fault injection is forbidden in production deployments")
    raw = os.environ.get("SKYLENS_BACKUP_FAULTS", "")
    return [part.strip() for part in raw.split(";") if part.strip()]


def inject_restore_fault(point: str, *, target: str | None = None, index: int | None = None) -> None:
    """Raise a deterministic one-shot error at a named restore mutation point.

    Supported specifications:
      db_after_delete:<collection>
      media_upload_at:<1-based-index>
      media_rollback_at:<1-based-index>

    The rollback fault is intentionally available for controlled engineering
    tests only; do not use it against a database/storage state that cannot be
    manually recovered from its safety archive.
    """
    global _media_rollback_count
    faults = _faults()
    if not faults:
        return

    if point == "media_rollback":
        _media_rollback_count += 1

    for specification in faults:
        if specification in _triggered:
            continue
        kind, separator, value = specification.partition(":")
        if not separator:
            continue
        matched = False
        if kind == "db_after_delete" and point == "db_after_delete":
            matched = target == value
        elif kind == "media_upload_at" and point == "media_upload":
            matched = str(index) == value
        elif kind == "media_rollback_at" and point == "media_rollback":
            matched = str(_media_rollback_count) == value
        if matched:
            _triggered.add(specification)
            logger.warning("CONTROLLED BACKUP TEST FAULT injected: %s", specification)
            raise RuntimeError(f"Controlled backup test fault: {specification}")


def fault_injection_status() -> dict:
    """Return safe, non-secret status for local operator diagnostics."""
    faults = _faults()
    return {
        "enabled": bool(faults),
        "configured_faults": faults,
        "triggered_faults": sorted(_triggered),
        "production_guard": "vercel_or_production_environment_blocked",
    }
