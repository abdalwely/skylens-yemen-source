"""Regression checks for the hardened session, backup and single-upload contracts."""
import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
PROJECT = BACKEND.parent


def test_backup_endpoints_are_super_admin_only():
    source = (BACKEND / "app/api/routes/backups.py").read_text(encoding="utf-8")
    assert "get_super_admin" in source
    assert "get_current_editor" not in source
    assert source.count("Depends(get_super_admin)") == 16
    assert '@api_router.post("/admin/backups/complete")' in source
    assert '@api_router.post("/admin/backups/restore-upload")' in source
    assert 'return await create_legacy_json_backup()' in source


def test_backup_restore_has_validation_integrity_safety_backup_and_rollback():
    source = "\n".join(path.read_text(encoding="utf-8") for path in (BACKEND / "app/services/backup_engine").glob("*.py"))
    for required in (
        "validate_backup_payload(payload)",
        '"algorithm": "sha256"',
        "secrets.compare_digest",
        "backup_type=\"safety\"",
        "rollback_errors",
        "db_name",
    ):
        assert required in source


def test_new_media_uploads_use_one_public_object_only():
    service = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    upload = service.split("async def upload_media_file", 1)[1]
    assert "purpose" not in upload.split("IMAGE_UPLOAD_TYPES", 1)[0]
    assert "SUPABASE_STORAGE_BUCKET" in service
    assert "SUPABASE_ORIGINALS_BUCKET" not in service
    client = (PROJECT / "frontend/src/features/admin/mediaUpload.js").read_text(encoding="utf-8")
    assert "upload(uploadFile, kind)" in client
    assert 'fd.append("purpose"' not in client
    assert "makeVideoPoster" not in client
    assert 'upload(file, "image", "original")' not in client
    assert 'getContext("2d", { alpha: true })' in client


def test_private_original_storage_is_not_an_active_dependency():
    admin = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    media_routes = (BACKEND / "app/api/routes/media.py").read_text(encoding="utf-8")
    media_ui = (PROJECT / "frontend/src/features/admin/pages/MediaManager.jsx").read_text(encoding="utf-8")
    assert "validate_private_storage_references" not in admin
    assert "collect_private_storage_refs" not in admin
    assert "delete_private_storage_object" not in admin
    assert "create_private_signed_url" not in media_routes
    assert 'raise HTTPException(410' in media_routes
    assert '"/admin/storage/private-object"' not in media_ui


def test_existing_underscore_slugs_remain_valid():
    admin = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    assert 'SLUG_PATTERN = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*")' in admin
    assert "hyphens or underscores" in admin


def test_frontend_env_example_does_not_override_dev_websocket_port():
    env_example = (PROJECT / "frontend/.env.example").read_text(encoding="utf-8")
    assert "WDS_SOCKET_PORT" not in env_example


def test_social_platform_embeds_are_not_part_of_the_gallery():
    """A legacy component may remain on disk, but the application must not use it."""
    import re

    src = PROJECT / "frontend/src"
    legacy_component = src / "features/media/components/SocialEmbed.jsx"
    for path in src.rglob("*"):
        if path.suffix not in {".js", ".jsx", ".ts", ".tsx"}:
            continue
        # Ignore the legacy component's own implementation: its presence alone is
        # harmless. Only imports or JSX usage from the rest of the application
        # would reintroduce social embeds into the gallery.
        if path.resolve() == legacy_component.resolve():
            continue
        source = path.read_text(encoding="utf-8")
        assert not re.search(r"\bSocialEmbed\b", source), str(path.relative_to(src))


def test_public_page_endpoint_excludes_unpublished_documents():
    source = (BACKEND / "app/api/routes/public.py").read_text(encoding="utf-8")
    assert 'find_by_slug("pages", slug, published=True)' in source


def test_public_translation_key_sets_match():
    source = (PROJECT / "frontend/src/app/providers/LanguageContext.jsx").read_text(encoding="utf-8")
    key_sets = {}
    for language in ("ar", "en"):
        start = source.index(f"  {language}: {{")
        end = source.index("\n  },", start)
        key_sets[language] = set(re.findall(r'"([^"\n]+)"\s*:', source[start:end]))
    assert key_sets["ar"] == key_sets["en"]
    assert key_sets["ar"]


def test_zip_backup_contains_database_manifest_preview_files_and_hash_validation():
    source = "\n".join(path.read_text(encoding="utf-8") for path in (BACKEND / "app/services/backup_engine").glob("*.py"))
    storage = (BACKEND / "app/services/backup_engine/storage.py").read_text(encoding="utf-8")
    listing = storage.split("async def list_preview_media_objects", 1)[1].split("def _safe_archive_media_path", 1)[0]
    assert 'await walk("media")' in listing
    assert "await walk(object_path)" in listing
    for required in (
        '"format": "skylens-yemen-backup"',
        '"media_bucket": "skylens-media"',
        '"database/collections.json"',
        '"manifest.json"',
        "hashlib.sha256",
        "validate_zip_archive",
        "posixpath.normpath",
        "stat.S_ISLNK",
        "collect_public_storage_refs",
        "missing_media",
    ):
        assert required in source


def test_restore_never_replaces_current_admin_profiles_and_keeps_legacy_json_support():
    source = "\n".join(path.read_text(encoding="utf-8") for path in (BACKEND / "app/services/backup_engine").glob("*.py"))
    assert 'if name.lower().endswith(".zip")' in source
    assert 'name.lower().endswith(".zip")' in source
    assert 'name for name in BACKUP_COLLECTIONS.values() if name != "admin_profiles"' in source
    assert "create_legacy_json_backup" in source
    assert "login_attempts.delete_many" in source


def test_public_media_uses_single_preview_bucket_and_original_post_is_optional():
    source = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    assert 'MEDIA_BUCKET = "skylens-media"' in source
    assert 'if original_url and not is_legacy' in source
    assert 'elif not original_url:' not in source
    assert 'poster_url' in source


def test_backup_job_api_and_progress_reporting_are_wired():
    routes = (BACKEND / "app/api/routes/backups.py").read_text(encoding="utf-8")
    jobs = (BACKEND / "app/services/backup_engine/jobs.py").read_text(encoding="utf-8")
    archive = (BACKEND / "app/services/backup_engine/archive.py").read_text(encoding="utf-8")
    restore = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    ui = (PROJECT / "frontend/src/features/admin/pages/BackupsPage.jsx").read_text(encoding="utf-8")
    for route in (
        '"/admin/backups/jobs/create"',
        '"/admin/backups/jobs/{name}/restore"',
        '"/admin/backups/jobs/restore-upload"',
        '"/admin/backups/jobs/active"',
        '"/admin/backups/jobs/{job_id}"',
    ):
        assert route in routes
    assert "asyncio.create_task" in jobs
    assert "active_job()" in jobs
    assert "report_progress(" in archive
    assert "report_progress(" in restore
    assert "backup-job-progress" in ui
    assert "aria-valuenow" in ui


def test_restore_does_not_touch_database_until_media_uploads_finish():
    restore = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    restore_body = restore.split("async def restore_zip_backup", 1)[1]
    media_phase = restore_body.index('report_progress(60, "restoring_media"')
    database_phase = restore_body.index('report_progress(82, "restoring_database"')
    first_collection_delete = restore_body.index('await db[collection_name].delete_many({})')
    assert media_phase < database_phase < first_collection_delete
    assert "database_started = False" in restore_body


def test_preview_media_upload_is_retried_and_hash_verified():
    storage = (BACKEND / "app/services/backup_engine/storage.py").read_text(encoding="utf-8")
    upload = storage.split("async def upload_preview_media", 1)[1]
    assert "range(1, 4)" in upload
    assert 'media_storage_request("GET"' in upload
    assert "hashlib.sha256" in upload
