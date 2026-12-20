# Database

MongoDB collection names and resource mappings are retained in `backend/app/core/constants.py`. Mongo access is initialized in `backend/app/core/database.py`; repository modules provide persistence operations for public content, admin CRUD, identities, settings, and media-bearing records.

## Seed lifecycle

- `seed_meta` marks completion of the initial demo-data bootstrap.
- After the marker exists, startup does not recreate intentionally deleted demo records. Administrators can use the explicit Demo Manager restore action.
- Newly initialized demo page fixtures `home_intro` and `about` are explicitly marked `published: true`; newly created pages in the admin manager default to `published: false`.
- Older page records without a `published` field remain hidden from public reads. Review `backend/scripts/publish_demo_pages.py` in dry-run mode before applying the targeted legacy-page migration.

## Index lifecycle

- Startup creates indexes only when safe; it does not drop existing indexes.
- A conflicting non-unique slug index or duplicate slug values prevent creation of the unique slug index. Review `backend/scripts/migrate_slug_indexes.py` in dry-run mode; `--apply` only replaces single-field non-unique slug indexes when no duplicate slugs exist.
- Index creation failures on administrator/login collections must be diagnosed from the logged MongoDB error code, existing index options, duplicate records, and the MongoDB user's permissions. The application does not delete records to make an index succeed.

No collection rename or automatic document-wide migration is performed at startup.
