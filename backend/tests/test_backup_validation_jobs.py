from pathlib import Path


def test_validation_is_started_as_background_job():
    source = (Path(__file__).resolve().parents[1] / "app/api/routes/backups.py").read_text(encoding="utf-8")
    assert '@api_router.post("/admin/backups/jobs/{name}/validate", status_code=202)' in source
    assert 'start_job("validate", lambda: validate_backup_archive(name), metadata={"file": name})' in source


def test_validation_only_does_not_retain_all_media_payloads():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/validation.py").read_text(encoding="utf-8")
    assert 'include_media_content: bool = True' in source
    assert 'if include_media_content else []' in source


def test_archive_validation_runs_sync_checks_in_worker_threads():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/catalog.py").read_text(encoding="utf-8")
    assert "await asyncio.to_thread(" in source
    assert "validate_zip_archive, content, include_media_content=False" in source
    assert "await asyncio.to_thread(json_util.loads, content)" in source
    assert "await asyncio.to_thread(validate_backup_payload, payload)" in source


def test_job_lifecycle_records_duration_and_terminal_logs():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    assert '"started_at": None, "finished_at": None, "duration_seconds": None' in source
    assert '"validate": "التحقق من سلامة نسخة احتياطية"' in source
    assert '"Backup job %s started:' in source
    assert '"Backup job %s completed:' in source
    assert '"Backup job %s failed:' in source
    assert '"Backup job %s cancelled:' in source
    assert 'await JOBS.insert_one(job)' in source
    assert 'await JOBS.update_one' in source
    assert 'await LOCKS.insert_one' in source
    assert 'async def initialize_job_store()' in source
    assert '"status": "interrupted"' in source
    assert 'await _release_lock(job_id)' in source


def test_stage5_jobs_are_persisted_and_restart_recovery_is_manual():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    assert 'db["backup_jobs"]' in source
    assert 'db["backup_operation_locks"]' in source
    assert 'await JOBS.create_index("job_id", unique=True' in source
    assert 'await LOCKS.insert_one' in source
    assert '"status": "interrupted"' in source
    assert '"operation": "restore-recovery"' in source
    assert 'async def acknowledge_interrupted_restore' in source
    assert '"recovery_acknowledged": True' in source


def test_stage5_recent_jobs_and_recovery_routes_are_admin_protected():
    source = (Path(__file__).resolve().parents[1] / "app/api/routes/backups.py").read_text(encoding="utf-8")
    assert '@api_router.get("/admin/backups/jobs/recent")' in source
    assert '@api_router.post("/admin/backups/jobs/{job_id}/acknowledge-recovery")' in source
    assert 'return {"jobs": await recent_jobs(10)}' in source


def test_recovery_lock_is_never_released_after_failed_restore_rollback():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    assert "if preserve_recovery_lock:" in source
    assert "else:\n                await _release_lock(job_id)" in source
    recovery_branch = source.split("except HTTPException as exc:", 1)[1].split("except Exception as exc:", 1)[0]
    assert recovery_branch.index("preserve_recovery_lock = True") < recovery_branch.index("await LOCKS.update_one")
    assert 'recovery_required = kind == "restore"' in source
    assert "Global backup lock intentionally retained" in source


def test_recovery_acknowledgement_checks_conditional_update_before_unlocking():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    ack = source.split("async def acknowledge_interrupted_restore", 1)[1].split("async def recent_jobs", 1)[0]
    assert '"status": {"$in": ["interrupted", "recovery_required"]}' in ack
    assert "acknowledgement.matched_count != 1" in ack
    assert ack.index("acknowledgement.matched_count != 1") < ack.index("await LOCKS.delete_one")


def test_stage52_shutdown_stops_new_jobs_before_closing_mongodb():
    backend = Path(__file__).resolve().parents[1]
    jobs = (backend / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    main = (backend / "app/main.py").read_text(encoding="utf-8")
    assert "async def shutdown_job_coordinator(grace_period: float = 20.0)" in jobs
    assert "_accepting_operations = False" in jobs
    assert "await asyncio.wait(tasks" in jobs
    assert "task.cancel()" in jobs
    assert "await asyncio.gather(*pending, return_exceptions=True)" in jobs
    assert "_ensure_accepting_operations()" in jobs
    assert main.index("await shutdown_job_coordinator") < main.index("await close_database()")


def test_stage52_cancelled_restore_persists_interrupted_state_and_retains_lock():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    cancellation = source.split("except asyncio.CancelledError:", 1)[1].split("except HTTPException as exc:", 1)[0]
    assert '"stage": "interrupted_during_shutdown"' in cancellation
    assert '"owner": "recovery-required"' in cancellation
    assert "await JOBS.update_one" in cancellation
    assert "await LOCKS.update_one" in cancellation
    assert "if preserve_recovery_lock:" in source


def test_stage53_persists_safety_backup_reference_before_restore_mutations():
    backend = Path(__file__).resolve().parents[1]
    restore = (backend / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    zip_restore = restore.split("async def restore_zip_backup", 1)[1].split("async def restore_backup_archive", 1)[0]
    assert zip_restore.index("safety_backup = await create_backup_archive") < zip_restore.index("await record_job_metadata(")
    assert zip_restore.index('recovery_checkpoint="safety_backup_created"') < zip_restore.index("await upload_preview_media(")
    assert zip_restore.index('recovery_checkpoint="safety_backup_created"') < zip_restore.index('recovery_checkpoint="database_restore_started"')
    assert 'safety_backup_storage=safety_backup["storage"]' in restore


def test_stage53_job_metadata_is_scoped_and_allowlisted():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    assert '_current_job_id = contextvars.ContextVar("backup_current_job_id", default=None)' in source
    assert "async def record_job_metadata(**fields):" in source
    assert '"safety_backup", "safety_backup_storage", "safety_backup_recorded_at"' in source
    assert '"recovery_checkpoint", "media_orphan_candidates"' in source
    assert '_current_job_id.set(job_id)' in source
    assert '_current_job_id.reset(job_token)' in source
    assert 'if result.matched_count != 1:' in source


def test_stage53_records_unreferenced_media_candidates_without_deleting_them():
    source = (Path(__file__).resolve().parents[1] / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    rollback = source.split("async def _rollback_zip_restore", 1)[1].split("async def restore_zip_backup", 1)[0]
    assert "orphan_candidates = sorted(path for path in attempted_media if path not in safety_media_map)" in rollback
    assert "media_orphan_candidates=orphan_candidates" in rollback
    assert "rollback_incomplete" in source
    assert "delete_preview_media" not in source
