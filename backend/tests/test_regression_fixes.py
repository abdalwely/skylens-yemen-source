"""Regression checks for defects found during the full-project audit."""
import ast
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
PROJECT = BACKEND.parent


def test_backup_bucket_guard_has_single_definition():
    source = (BACKEND / "app/services/backup_engine/storage.py").read_text(encoding="utf-8")
    tree = ast.parse(source)
    matches = [node for node in tree.body if isinstance(node, ast.AsyncFunctionDef)
               and node.name == "ensure_backup_bucket_private"]
    assert len(matches) == 1


def test_demo_seed_is_one_time_and_does_not_reconcile_deleted_records():
    source = (BACKEND / "app/services/seed_service.py").read_text(encoding="utf-8")
    assert "has_seed_metadata(SEED_KEY)" in source
    assert '"completed": True' in source


def test_demo_pages_are_explicitly_published_in_seed_data():
    source = (BACKEND / "app/seeds/demo_data.py").read_text(encoding="utf-8")
    start = source.index("DEMO_PAGES = [")
    end = source.index("\n\nDEMO_SETTINGS", start)
    pages = ast.literal_eval(source[start + len("DEMO_PAGES = "):end])
    assert {page["slug"] for page in pages} == {"home_intro", "about"}
    assert all(page.get("is_demo") is True and page.get("published") is True for page in pages)


def test_slug_index_setup_does_not_create_conflicting_non_unique_index():
    source = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    assert 'name="idx_slug"' not in source
    assert "index_information()" in source
    assert 'unique=True, sparse=True, name="uniq_slug"' in source


def test_health_endpoint_checks_database_readiness():
    source = (BACKEND / "app/api/routes/public.py").read_text(encoding="utf-8")
    health = source.split('@api_router.get("/health")', 1)[1].split('@api_router.get("/settings")', 1)[0]
    assert "HealthRepository.ping()" in health
    assert "503" in health


def test_static_server_uses_path_relative_checks():
    source = (PROJECT / "frontend/server.static.js").read_text(encoding="utf-8")
    assert "path.relative(build, file)" in source
    assert "path.relative(pubDir, pubFile)" in source


def test_legacy_demo_page_migration_is_dry_run_by_default():
    source = (BACKEND / "scripts/publish_demo_pages.py").read_text(encoding="utf-8")
    assert 'parser.add_argument("--apply"' in source
    assert '"published": None' in source
    assert "for seed in DEMO_PAGES" in source
    assert '"published": True' in source and '"is_demo": True' in source


def test_media_replace_checks_database_update_before_old_file_cleanup():
    source = (BACKEND / "app/api/routes/media.py").read_text(encoding="utf-8")
    replace = source.split("async def admin_replace_media", 1)[1].split('@api_router.get("/media/', 1)[0]
    assert "update_result.matched_count == 0" in replace
    assert replace.index("update_result.matched_count == 0") < replace.index("old_reference = verified_media_storage_reference(old)")


def test_csrf_middleware_rejects_cross_site_without_origin():
    source = (BACKEND / "app/main.py").read_text(encoding="utf-8")
    assert 'fetch_site == "cross-site"' in source


def test_static_server_uses_injected_host_port_and_npm_build():
    source = (PROJECT / "frontend/server.static.js").read_text(encoding="utf-8")
    assert 'process.env.PORT' in source and 'process.env.HOST' in source
    assert '"run", "build"' in source


def test_cors_example_includes_static_preview_origin():
    source = (BACKEND / ".env.example").read_text(encoding="utf-8")
    assert "http://localhost:3100" in source


def test_backups_page_has_no_duplicate_auth_import():
    source = (PROJECT / "frontend/src/features/admin/pages/BackupsPage.jsx").read_text(encoding="utf-8")
    statement = 'import { useAuth } from "@/features/authentication/context/AuthContext";'
    assert source.count(statement) == 1

def test_admin_login_is_marked_noindex():
    source = (PROJECT / "frontend/src/features/admin/AdminLogin.jsx").read_text(encoding="utf-8")
    assert "noindex" in source and "PageSeo" in source


def test_access_tokens_are_always_bound_to_database_sessions():
    source = (BACKEND / "app/core/security.py").read_text(encoding="utf-8")
    assert "Session-bound access token required" in source
    assert "def create_access_token(user_id: str, email: str, session_id: str)" in source
    assert "session_valid" in source

def test_password_change_handles_missing_admin_record():
    source = (BACKEND / "app/api/routes/auth.py").read_text(encoding="utf-8")
    assert 'if not doc or not doc.get("password_hash")' in source

def test_user_session_revocation_only_when_security_fields_change():
    source = (BACKEND / "app/services/user_service.py").read_text(encoding="utf-8")
    assert "invalidate_sessions = (" in source
    assert "if invalidate_sessions:" in source

def test_frontend_clears_stale_session_after_refresh_failure():
    api = (PROJECT / "frontend/src/shared/lib/api.js").read_text(encoding="utf-8")
    auth = (PROJECT / "frontend/src/features/authentication/context/AuthContext.jsx").read_text(encoding="utf-8")
    assert 'skylens:session-expired' in api and 'skylens:session-expired' in auth


def test_slug_index_migration_is_dry_run_and_refuses_duplicates():
    source = (BACKEND / "scripts/migrate_slug_indexes.py").read_text(encoding="utf-8")
    assert 'parser.add_argument("--apply"' in source
    assert '"$match": {"count": {"$gt": 1}}' in source
    assert "drop_index(name)" in source


def test_backup_listing_has_local_fallback_and_delete_keeps_local_on_cloud_error():
    source = (BACKEND / "app/services/backup_engine/catalog.py").read_text(encoding="utf-8")
    listing = source.split("async def list_backup_archives", 1)[1].split("async def read_backup_archive_with_source", 1)[0]
    deletion = source.split("async def delete_backup_archive", 1)[1]
    assert "returning local archives only" in listing
    assert "exc.status_code != 404" in deletion

def test_restore_preserves_current_admin_profiles_and_clears_login_attempts():
    source = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    database = (BACKEND / "app/services/backup_engine/database.py").read_text(encoding="utf-8")
    restore = source.split("async def restore_backup_archive", 1)[1]
    assert '"admin_profiles"' in database
    assert "admin_profiles_preserved" in restore
    assert "login_attempts_cleared" in restore
    assert "auth_sessions.update_many" not in restore
    assert '"storage": source' in restore

def test_backup_bucket_is_verified_without_automatic_creation():
    source = (BACKEND / "app/services/backup_engine/storage.py").read_text(encoding="utf-8")
    guard = source.split("async def ensure_backup_bucket_private", 1)[1].split("async def backup_storage_request", 1)[0]
    assert "session.post" not in guard
    assert "أنشئه يدوياً" in guard


def test_static_server_reports_not_ready_during_missing_build():
    source = (PROJECT / "frontend/server.static.js").read_text(encoding="utf-8")
    assert 'res.writeHead(503' in source
    assert '"Retry-After": "6"' in source
    assert '"X-Content-Type-Options": "nosniff"' in source


def test_startup_index_setup_reuses_existing_indexes_without_dropping_them():
    source = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    assert "async def ensure_index(" in source
    assert "collection.index_information()" in source
    assert "collection.drop_index" not in source
    assert "unique_guard_field=unique_guard" in source
    assert "expireAfterSeconds" in source


def test_media_storage_bucket_is_fixed_to_project_policy():
    source = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    assert 'MEDIA_BUCKET = "skylens-media"' in source
    assert 'configured_bucket != MEDIA_BUCKET' in source

def test_media_normalization_tolerates_malformed_legacy_items():
    source = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    assert "def media_sort_key(value):" in source
    assert "except (TypeError, ValueError):" in source


def test_language_context_does_not_persist_default_before_user_choice():
    source = (PROJECT / "frontend/src/app/providers/LanguageContext.jsx").read_text(encoding="utf-8")
    assert "const [hasPreference, setHasPreference]" in source
    assert "if (hasPreference) {" in source
    assert "setHasPreference(true);" in source


def test_admin_login_route_checks_existing_session_before_rendering_form():
    auth = (PROJECT / "frontend/src/features/authentication/context/AuthContext.jsx").read_text(encoding="utf-8")
    login = (PROJECT / "frontend/src/features/admin/AdminLogin.jsx").read_text(encoding="utf-8")
    assert 'const needsAdminCheck = pathname.startsWith("/admin");' in auth
    assert "if (checking) return <Loader />;" in login


def test_admin_password_forms_match_backend_utf8_byte_limits():
    users = (PROJECT / "frontend/src/features/admin/pages/AdminUsersPage.jsx").read_text(encoding="utf-8")
    settings = (PROJECT / "frontend/src/features/admin/pages/SettingsPage.jsx").read_text(encoding="utf-8")
    assert "new TextEncoder().encode" in users and "new TextEncoder().encode" in settings
    assert "utf8ByteLength(newPassword) > 72" in users
    assert "utf8ByteLength(pw.new_password) > 72" in settings


def test_password_schema_leaves_utf8_byte_validation_to_services():
    users = (BACKEND / "app/schemas/users.py").read_text(encoding="utf-8")
    auth = (BACKEND / "app/schemas/auth.py").read_text(encoding="utf-8")
    assert "Field(min_length=12)" not in users
    assert "new_password: str = Field(min_length=1, max_length=256)" in users
    assert "new_password: str = Field(min_length=1, max_length=256)" in auth


def test_media_reference_cleanup_matches_url_path_across_public_host_changes():
    source = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    helper = source.split("async def _storage_reference_is_used", 1)[1].split("async def delete_storage_objects", 1)[0]
    assert "deployment may change its Supabase public URL" in helper
    assert '"$regex": suffix' in helper
    assert "SUPABASE_PUBLIC_URL" not in helper


def test_admin_crud_requires_new_images_to_use_managed_media_bucket():
    media = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    admin = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    assert "def validate_image_fields(" in media
    assert "validate_image_fields(resource, body)" in admin
    assert "validate_image_fields(resource, body, existing)" in admin
    assert 'validate_image_fields("settings", payload, current)' in admin


def test_backup_bucket_is_fixed_and_separate_from_media_bucket():
    source = (BACKEND / "app/services/backup_engine/common.py").read_text(encoding="utf-8")
    storage = (BACKEND / "app/services/backup_engine/storage.py").read_text(encoding="utf-8")
    assert 'BACKUP_BUCKET = "skylens-backups"' in source
    assert 'bucket != BACKUP_BUCKET' in storage


def test_backup_listing_paginates_and_download_is_not_cacheable():
    service = (BACKEND / "app/services/backup_engine/catalog.py").read_text(encoding="utf-8")
    route = (BACKEND / "app/api/routes/backups.py").read_text(encoding="utf-8")
    listing = service.split("async def list_backup_archives", 1)[1].split("async def read_backup_archive_with_source", 1)[0]
    assert "while True:" in listing and "offset += len(batch)" in listing
    assert '"Cache-Control": "no-store, private"' in route


def test_public_media_normalization_removes_legacy_gallery_video_urls():
    source = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    assert source.count('doc.pop("gallery", None)') >= 2
    assert source.count('doc.pop("videos", None)') >= 2


def test_nested_public_portfolio_cards_use_media_normalization():
    source = (BACKEND / "app/api/routes/public.py").read_text(encoding="utf-8")
    assert "def public_portfolio_card(document):" in source
    assert "public_portfolio_card(item)" in source
    assert "works = [public_portfolio_card(item)" in source


def test_admin_email_lookup_is_case_insensitive_for_legacy_records():
    repo = (BACKEND / "app/repositories/auth_repository.py").read_text(encoding="utf-8")
    security = (BACKEND / "app/core/security.py").read_text(encoding="utf-8")
    assert '"$options": "i"' in repo
    assert '"$options": "i"' in security


def test_static_server_recovers_when_build_process_cannot_start():
    source = (PROJECT / "frontend/server.static.js").read_text(encoding="utf-8")
    assert 'child.on("error"' in source
    assert 'child.on("exit"' in source


def test_content_relationship_updates_attempt_compensating_rollback():
    source = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    update = source.split("async def update_resource", 1)[1].split("async def delete_resource", 1)[0]
    assert "parent_update_applied" in update
    assert "_rollback_slug_change(resource, new_slug, old_slug)" in update
    assert 'restore_update["$unset"]' in update
    assert "Content relationship rollback incomplete" in update


def test_admin_email_index_checks_case_insensitive_duplicates():
    source = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    assert "case_insensitive_guard=False" in source
    assert '"$toLower": f"${unique_guard_field}"' in source
    assert 'collection.name == "admin_profiles"' in source


def test_local_backup_fallback_is_labeled_in_api_and_admin_ui():
    service = (BACKEND / "app/services/backup_engine/archive.py").read_text(encoding="utf-8")
    ui = (PROJECT / "frontend/src/features/admin/pages/BackupsPage.jsx").read_text(encoding="utf-8")
    assert 'storage = "local"' in service
    assert 'result.storage === "local"' in ui
    assert 'b.storage === "local"' in ui


def test_backup_restore_keeps_the_current_admin_session():
    source = (PROJECT / "frontend/src/features/admin/pages/BackupsPage.jsx").read_text(encoding="utf-8")
    assert "const { user } = useAuth();" in source
    assert "admin_profiles_preserved" in (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    assert "await logout();" not in source
    assert 'navigate("/admin/login", { replace: true });' not in source


def test_backup_list_does_not_report_empty_when_storage_is_unavailable():
    source = (BACKEND / "app/services/backup_engine/catalog.py").read_text(encoding="utf-8")
    listing = source.split("async def list_backup_archives", 1)[1].split("async def read_backup_archive_with_source", 1)[0]
    assert "cloud_unavailable = True" in listing
    assert "if cloud_unavailable and not items" in listing
    assert "503" in listing


def test_backup_page_shows_retry_state_when_list_api_fails():
    source = (PROJECT / "frontend/src/features/admin/pages/BackupsPage.jsx").read_text(encoding="utf-8")
    assert "const [loadError, setLoadError]" in source
    assert "setBackups([]);" in source
    assert "onClick={load}" in source


def test_public_page_gallery_images_are_filtered_to_managed_supabase_media():
    media = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    public = (BACKEND / "app/api/routes/public.py").read_text(encoding="utf-8")
    assert "def normalize_gallery_images(" in media
    assert "normalize_gallery_images(to_public_safe(doc), public=True)" in public


def test_admin_resource_api_supports_server_side_pagination_and_search():
    route = (BACKEND / "app/api/routes/admin.py").read_text(encoding="utf-8")
    service = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    repo = (BACKEND / "app/repositories/admin_repository.py").read_text(encoding="utf-8")
    ui = (PROJECT / "frontend/src/features/admin/pages/ResourceManager.jsx").read_text(encoding="utf-8")
    assert "list_resource_page" in route and "page_size: int = Query" in route
    assert "count_documents(query)" in repo
    assert '"$regex": pattern' in service
    assert 'page_size: "50"' in ui
    assert "pageInfo.pages > 1" in ui


def test_backup_list_warns_when_only_local_archives_are_visible():
    service = (BACKEND / "app/services/backup_engine/catalog.py").read_text(encoding="utf-8")
    ui = (PROJECT / "frontend/src/features/admin/pages/BackupsPage.jsx").read_text(encoding="utf-8")
    assert "cloud_status == 409" in service
    assert 'backups?.some((backup) => backup.warning)' in ui


def test_legacy_media_is_recovered_when_media_array_is_empty():
    source = (BACKEND / "app/services/media_service.py").read_text(encoding="utf-8")
    assert 'isinstance(media, list) and (media or not (doc.get("gallery") or doc.get("videos")))' in source
    assert 'raw.get("url") if isinstance(raw, dict) else raw' in source


def test_sitemap_script_loads_site_and_backend_urls_from_frontend_env_file():
    script = (PROJECT / "frontend/scripts/generate-sitemap.js").read_text(encoding="utf-8")
    env = (PROJECT / "frontend/.env.example").read_text(encoding="utf-8")
    assert "async function loadLocalEnv()" in script
    assert "await loadLocalEnv();" in script
    assert "SITE_URL=https://your-domain.example" in env


def test_public_settings_api_uses_allowlist_and_social_url_validation():
    public = (BACKEND / "app/api/routes/public.py").read_text(encoding="utf-8")
    admin = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    assert "def _public_settings_payload(document):" in public
    assert "social_hosts.get(platform)" in public
    assert "def _validate_settings_payload(payload: dict):" in admin
    assert "_validate_settings_payload(payload)" in admin


def test_singleton_settings_and_seed_metadata_have_guarded_unique_indexes():
    source = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    assert "uniq_site_settings_key" in source
    assert "uniq_seed_meta_key" in source


def test_backup_restore_validates_unique_singleton_collection_keys():
    source = (BACKEND / "app/services/backup_engine/validation.py").read_text(encoding="utf-8")
    assert 'for collection_name in ("site_settings", "seed_meta")' in source
    assert "مفاتيح مكررة" in source


def test_slug_index_migration_restores_old_indexes_if_replacement_fails():
    source = (BACKEND / "scripts/migrate_slug_indexes.py").read_text(encoding="utf-8")
    assert "unsafe_options" in source
    assert "dropped = []" in source
    assert "could not restore old index" in source


def test_demo_page_publish_migration_requires_seed_marker_and_exact_seed_match():
    source = (BACKEND / "scripts/publish_demo_pages.py").read_text(encoding="utf-8")
    assert "if not marker:" in source
    assert "COMPARE_FIELDS" in source
    assert "content differs from the canonical demo seed" in source
    assert '"published": None' in source
    assert "Dry run only" in source


def test_partial_unique_indexes_are_not_treated_as_global_constraints():
    lifecycle = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    migration = (BACKEND / "scripts/migrate_slug_indexes.py").read_text(encoding="utf-8")
    assert 'not details.get("partialFilterExpression")' in lifecycle
    assert "existing_unique_index" in migration


def test_slug_index_detection_checks_all_indexes_before_reporting_legacy_conflict():
    lifecycle = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    slug_setup = lifecycle.split("async def ensure_slug_index", 1)[1].split("\n\nasync def ensure_index", 1)[0]
    assert "slug_indexes = [" in slug_setup
    assert "valid_unique = [" in slug_setup
    assert slug_setup.index("if valid_unique:") < slug_setup.index("non_unique = [")
    assert 'return "already_unique"' in slug_setup
    assert "existing non-unique index(es)" in slug_setup


def test_slug_migration_reports_sparse_unique_indexes_without_calling_them_global():
    migration = (BACKEND / "scripts/migrate_slug_indexes.py").read_text(encoding="utf-8")
    assert 'coverage = "sparse unique" if info.get("sparse") else "non-sparse unique"' in migration
    assert "global unique slug index already exists" not in migration
    assert "whose slug field is missing" in migration


def test_public_nav_unifies_works_and_projects_without_removing_legacy_detail_routes():
    app = (PROJECT / "frontend/src/App.js").read_text(encoding="utf-8")
    nav = (PROJECT / "frontend/src/components/Navbar.js").read_text(encoding="utf-8")
    portfolio = (PROJECT / "frontend/src/features/portfolio/pages/Portfolio.js").read_text(encoding="utf-8")
    assert 'path="/projects" element={<Navigate to="/portfolio?type=project" replace />}' in app
    assert 'path="/projects/:slug" element={<ProjectDetail />}' in app
    assert 'to: "/projects"' not in nav
    assert '...(projects || []).map' in portfolio


def test_cover_lightbox_button_and_public_image_fallbacks_are_active():
    lightbox = (PROJECT / "frontend/src/components/ImageLightboxButton.jsx").read_text(encoding="utf-8")
    about = (PROJECT / "frontend/src/features/company/pages/About.js").read_text(encoding="utf-8")
    home = (PROJECT / "frontend/src/features/home/pages/Home.js").read_text(encoding="utf-8")
    assert 'onClick={() => setOpen(true)}' in lightbox
    assert 'event.key === "Escape"' in lightbox
    assert "handleImageFallback" in about and "gallery_images" in about
    assert "handleImageFallback" in home and "hero_image" in home


def test_video_playback_is_click_gated_and_original_link_is_conditional():
    media = (PROJECT / "frontend/src/features/media/components/MediaItem.jsx").read_text(encoding="utf-8")
    assert "onClick={openViewer}" in media
    assert "autoPlay" in media  # Only in the modal opened by the click handler.
    assert "{link && (" in media
    assert "signed-url" not in media


def test_safety_backups_are_distinguishable_in_filename_and_manifest():
    source = (BACKEND / "app/services/backup_engine/archive.py").read_text(encoding="utf-8")
    restore = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    assert 'prefix = "safety-backup" if backup_type == "safety" else "backup"' in source
    assert '"backup_type": backup_type' in source
    assert '"backup_reason"' in source
    assert 'backup_type="safety"' in restore


def test_device_restore_endpoint_is_super_admin_only_and_limited_to_zip_json():
    routes = (BACKEND / "app/api/routes/backups.py").read_text(encoding="utf-8")
    service = (BACKEND / "app/services/backup_engine/restore.py").read_text(encoding="utf-8")
    assert '@api_router.post("/admin/backups/restore-upload")' in routes
    assert "user=Depends(get_super_admin)" in routes
    assert 'suffix not in {"zip", "json"}' in routes
    assert "restore_uploaded_backup(filename, content)" in routes
    assert 'if suffix == ".zip"' in service
    assert 'if suffix != ".json"' in service


def test_page_content_manager_documents_only_fields_consumed_by_current_pages():
    manager = (PROJECT / "frontend/src/features/admin/pages/ResourceManager.jsx").read_text(encoding="utf-8")
    assert 'slug: "home_intro"' in manager
    assert 'slug: "about"' in manager
    assert 'PAGE_FIELD_PRESETS' in manager
    assert '"intro_image", "gallery_images"' in manager
    assert "brand_ar/en وtagline_ar/en" in manager


def test_admin_content_api_ignores_retired_coordinates_without_mutating_existing_data():
    source = (BACKEND / "app/services/admin_service.py").read_text(encoding="utf-8")
    assert 'def _discard_legacy_coordinates(resource: str, payload: dict)' in source
    helper = source.split("def _discard_legacy_coordinates", 1)[1].split("\ndef _normalize_slug", 1)[0]
    assert '"countries", "cities", "portfolio", "projects"' in helper
    assert 'payload.pop("coordinates", None)' in helper
    assert source.count("_discard_legacy_coordinates(resource, body)") == 2


def test_coordinate_fields_and_gps_readouts_are_removed_from_frontend():
    resources = (PROJECT / "frontend/src/features/admin/resources.js").read_text(encoding="utf-8")
    detail = (PROJECT / "frontend/src/features/portfolio/pages/PortfolioDetail.js").read_text(encoding="utf-8")
    hud = (PROJECT / "frontend/src/components/HUD.js").read_text(encoding="utf-8")
    footer = (PROJECT / "frontend/src/components/Footer.js").read_text(encoding="utf-8")
    assert "coordinates.lat" not in resources and "coordinates.lng" not in resources
    assert "detail.coords" not in detail and "const coords" not in detail
    assert "GPS " not in hud and "coordinates?.lat" not in hud
    assert "footer.coordinates" not in footer
