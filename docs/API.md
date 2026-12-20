# API contract

The API remains mounted under `/api`. Existing method/path pairs are retained for compatibility. `POST /admin/backups` continues to create the legacy JSON format; `POST /admin/backups/complete` creates the complete ZIP archive. The legacy `DELETE /admin/storage/private-object` path is retained only to return HTTP 410 to older clients; it does not access or require a separate media bucket. The historical `/media/{resource}/{slug}/{media_id}/signed-url` route is also retained for compatibility but only returns a public preview URL (`expires_in: 0`); it does not mint a signed URL or access original/private media.

| Method | Path |
|---|---|
| GET | `/` |
| GET | `/admin/backups` |
| POST | `/admin/backups` (legacy JSON backup) |
| POST | `/admin/backups/complete` (ZIP + media + manifest) |
| POST | `/admin/backups/restore-upload` (multipart file upload from the admin device; ZIP or legacy JSON) |
| DELETE | `/admin/backups/{name}` |
| GET | `/admin/backups/{name}/download` |
| POST | `/admin/backups/{name}/validate` (read-only integrity check) |
| POST | `/admin/backups/{name}/restore` |
| POST | `/admin/demo/cleanup` |
| POST | `/admin/demo/hide-all` |
| GET | `/admin/demo/items` |
| POST | `/admin/demo/restore` |
| POST | `/admin/demo/show-all` |
| GET | `/admin/media` |
| PUT | `/admin/settings` |
| GET | `/admin/stats` |
| DELETE | `/admin/storage/object` |
| POST | `/admin/upload` |
| GET | `/admin/{resource}` |
| POST | `/admin/{resource}` |
| POST | `/admin/{resource}/bulk` |
| DELETE | `/admin/{resource}/{oid}` |
| PUT | `/admin/{resource}/{oid}` |
| DELETE | `/admin/{resource}/{oid}/media/{media_id}` |
| POST | `/admin/{resource}/{oid}/media/{media_id}/replace` |
| POST | `/auth/change-password` |
| POST | `/auth/login` |
| POST | `/auth/logout` |
| GET | `/auth/me` |
| POST | `/auth/refresh` |
| GET | `/cities` |
| GET | `/cities/{slug}` |
| GET | `/countries` |
| GET | `/countries/{slug}` |
| GET | `/health` |
| DELETE | `/admin/storage/private-object` (legacy; returns HTTP 410) |
| GET | `/media/{resource}/{slug}/{media_id}/signed-url` |
| GET | `/pages/{slug}` |
| GET | `/portfolio` |
| GET | `/portfolio/{slug}` |
| GET | `/projects` |
| GET | `/projects/{slug}` |
| GET | `/services` |
| GET | `/settings` |
| GET | `/stats` |

`GET /health` pings MongoDB and returns HTTP 503 when the database is unavailable. `GET /pages/{slug}` returns only explicitly published pages.

Admin resource lists preserve the legacy array response when called without pagination parameters. Supplying `page`, `page_size` (1–100), or `q` returns `{items,total,page,page_size,pages}` and performs search/pagination in MongoDB.

## Backup formats

- JSON backups remain supported through the existing `/admin/backups` endpoint and can still be downloaded/restored. They do not contain binary preview media.
- Complete ZIP backups are created through `/admin/backups/complete`. They contain `database/collections.json`, every listed object from `skylens-media`, and `manifest.json` with SHA-256 hashes, collection counts, and file-size metadata.
- Restore validates the ZIP entries, paths, file signatures, sizes, manifest, and hashes before writing. It creates a safety ZIP first, preserves the currently stored `admin_profiles`, and clears `login_attempts` after successful content restore. Existing media objects not referenced by the archive are not deleted.
- Manual ZIP archives use the `backup-` filename prefix. Safety archives created before restore use `safety-backup-`, and their manifest records `backup_type: safety`, `backup_reason`, and the restore target. The backup list exposes this classification.
- `/admin/backups/restore-upload` accepts a multipart `file` field from a super-admin. It validates the uploaded file in memory and restores it without persisting the uploaded source file as another backup. A safety ZIP is created in the configured backup storage before any restore writes.
