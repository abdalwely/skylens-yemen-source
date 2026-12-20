"""Application startup and index/seed lifecycle."""
from ...core.application import app, logger
from ...core.database import db
from ...core.security import seed_admin
from ...services.seed_service import seed_demo_if_needed


async def ensure_slug_index(collection):
    """Create a unique slug index only when safe and no conflicting index exists.

    Existing indexes are never dropped automatically. If an older non-unique
    slug index exists, the operator receives a clear warning and can migrate it
    after reviewing duplicate data.
    """
    indexes = await collection.index_information()
    slug_indexes = [
        (name, details)
        for name, details in indexes.items()
        if details.get("key", []) == [("slug", 1)] and name != "_id_"
    ]

    # Inspect every matching index before deciding. MongoDB may return a legacy
    # non-unique index before the valid unique index; returning on the first
    # match would produce a false startup warning.
    valid_unique = [
        (name, details) for name, details in slug_indexes
        if details.get("unique") and not details.get("partialFilterExpression")
    ]
    if valid_unique:
        return "already_unique"

    partial_unique = [
        name for name, details in slug_indexes
        if details.get("unique") and details.get("partialFilterExpression")
    ]
    if partial_unique:
        logger.warning(
            "Unique slug index on %s is partial (%s) and does not protect all records",
            collection.name, ", ".join(partial_unique),
        )
        return "conflict"

    non_unique = [name for name, _ in slug_indexes]
    if non_unique:
        logger.warning(
            "Unique slug index skipped for %s: existing non-unique index(es) %s must be reviewed manually",
            collection.name, ", ".join(non_unique),
        )
        return "conflict"

    duplicates = await collection.aggregate([
        {"$match": {"slug": {"$exists": True, "$ne": None}}},
        {"$group": {"_id": "$slug", "count": {"$sum": 1}}},
        {"$match": {"count": {"$gt": 1}}},
        {"$limit": 1},
    ]).to_list(1)
    if duplicates:
        logger.warning("Unique slug index skipped for %s: duplicate slugs already exist", collection.name)
        return "duplicates"
    await collection.create_index("slug", unique=True, sparse=True, name="uniq_slug")
    return "created"


async def ensure_index(collection, keys, options, unique_guard_field=None, case_insensitive_guard=False):
    """Reuse equivalent indexes and never replace existing indexes at startup."""
    key_pattern = [(keys, 1)] if isinstance(keys, str) else list(keys)
    if unique_guard_field:
        group_key = {"$toLower": f"${unique_guard_field}"} if case_insensitive_guard else f"${unique_guard_field}"
        duplicates = await collection.aggregate([
            {"$match": {unique_guard_field: {"$type": "string"}}},
            {"$group": {"_id": group_key, "count": {"$sum": 1}}},
            {"$match": {"count": {"$gt": 1}}},
            {"$limit": 1},
        ]).to_list(1)
        if duplicates:
            logger.warning(
                "Unique index skipped for %s.%s: duplicate values already exist",
                collection.name, unique_guard_field,
            )
            return "duplicates"

    indexes = await collection.index_information()
    for name, details in indexes.items():
        if details.get("key", []) != key_pattern:
            continue
        if options.get("unique") and details.get("partialFilterExpression"):
            logger.warning("Index %s.%s is partial; requested global uniqueness was skipped for manual review", collection.name, name)
            return "conflict"
        if options.get("unique") and not details.get("unique"):
            logger.warning(
                "Index %s.%s is non-unique; requested unique index %s was skipped for manual review",
                collection.name, name, options.get("name", key_pattern),
            )
            return "conflict"
        requested_ttl = options.get("expireAfterSeconds")
        if requested_ttl is not None and details.get("expireAfterSeconds") != requested_ttl:
            logger.warning(
                "Index %s.%s has TTL %s; requested TTL %s was not applied automatically",
                collection.name, name, details.get("expireAfterSeconds"), requested_ttl,
            )
            return "conflict"
        return "existing"

    await collection.create_index(keys, **options)
    return "created"


@app.on_event("startup")
async def on_startup():
    from ...core.security import get_jwt_secret
    # Fail fast on an unsafe or missing JWT signing secret.
    get_jwt_secret()

    # Persisted backup-job recovery; unfinished jobs are marked interrupted,
    # never automatically resumed. This uses dedicated operational collections.
    from ...services.backup_engine.jobs import initialize_job_store
    try:
        await initialize_job_store()
    except Exception:
        logger.exception("Backup job store initialization failed")
        raise

    index_jobs = [
        (db.admin_profiles, "email", {"unique": True, "sparse": True, "name": "uniq_admin_email"}, "email"),
        (db.site_settings, "key", {"unique": True, "sparse": True, "name": "uniq_site_settings_key"}, "key"),
        (db.seed_meta, "key", {"unique": True, "sparse": True, "name": "uniq_seed_meta_key"}, "key"),
        (db.login_attempts, "identifier", {"name": "idx_login_attempt_identifier"}, None),
        (db.login_attempts, "created_at", {"expireAfterSeconds": 86400, "name": "ttl_login_attempts"}, None),
        (db.auth_sessions, "expires_at", {"expireAfterSeconds": 0, "name": "ttl_auth_sessions"}, None),
    ]
    for collection, keys, options, unique_guard in index_jobs:
        try:
            await ensure_index(
                collection, keys, options,
                unique_guard_field=unique_guard,
                case_insensitive_guard=(collection.name == "admin_profiles" and keys == "email"),
            )
        except Exception as exc:
            details = getattr(exc, "details", None) or {}
            message = details.get("errmsg") or str(exc)
            logger.warning("Index setup failed for %s (%s, code=%s): %s",
                           collection.name, type(exc).__name__, getattr(exc, "code", "unknown"), message)

    for collection_name in ("countries", "cities", "portfolio_items", "services", "projects", "page_contents"):
        collection = db[collection_name]
        try:
            await ensure_index(
                collection,
                [("published", 1), ("is_hidden", 1), ("sort_order", 1)],
                {"name": "idx_public_sort"},
            )
        except Exception as exc:
            logger.warning("Public sort index setup failed for %s (%s): %s", collection_name,
                           type(exc).__name__, getattr(exc, "code", "unknown"))
        try:
            await ensure_slug_index(collection)
        except Exception as exc:
            logger.warning("Unique slug index setup failed for %s (%s): %s", collection_name,
                           type(exc).__name__, getattr(exc, "code", "unknown"))

    try:
        await ensure_index(db.portfolio_items, [("featured", -1), ("sort_order", 1)], {"name": "idx_portfolio_featured_sort"})
    except Exception as exc:
        logger.warning("Portfolio index setup failed (%s): %s", type(exc).__name__, getattr(exc, "code", "unknown"))
    try:
        await ensure_index(db.projects, [("country_slug", 1), ("city_slug", 1), ("sort_order", 1)], {"name": "idx_projects_location_sort"})
    except Exception as exc:
        logger.warning("Projects index setup failed (%s): %s", type(exc).__name__, getattr(exc, "code", "unknown"))

    await seed_admin()
    await seed_demo_if_needed()
