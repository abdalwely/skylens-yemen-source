# Deployment notes

## Backend (ASGI host)

- Keep the backend root configured so `server.py` is importable; ASGI target remains `server:app`.
- Configure `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=skylens-media`, and `SUPABASE_BACKUPS_BUCKET=skylens-backups`.
- Set `CORS_ORIGINS` to the exact deployed frontend origin(s), comma-separated. Never use `*` with credentialed cookies.
- Keep `SUPABASE_SERVICE_ROLE_KEY` on the backend only.
- `skylens-media` must be public for public gallery assets; `skylens-backups` must be private.
- Use a random `JWT_SECRET` of at least 32 UTF-8 bytes. `ADMIN_PASSWORD` must be 12–72 UTF-8 bytes for bcrypt.
- Local persistent installations may retain a local-only backup if cloud upload fails; the admin UI labels it clearly. Serverless deployments do not treat ephemeral local storage as a successful backup.

## Frontend

- Root directory: `frontend`.
- Install command: `yarn install --frozen-lockfile`.
- Build command: `yarn build` (CRACO); output directory: `build`.
- `yarn start` runs `server.static.js`. It uses `PORT` and `HOST` when provided, otherwise port `3100` and host `0.0.0.0`.
- `REACT_APP_BACKEND_URL` must point to the deployed backend origin.
- After the production domain and public API are available, generate `public/sitemap.xml` before building: set `SITE_URL` to the exact frontend domain and `SITEMAP_API_URL` to the backend origin, then run `yarn sitemap`.

Before switching production deployments, take a database backup and verify login, refresh/logout, public reads, admin CRUD, media upload/delete/replace, backup create/download/restore, and CORS in a staging environment.

## Data migration safeguards

- The application does not automatically drop existing indexes. Review `backend/scripts/migrate_slug_indexes.py` (dry-run by default) before using `--apply`.
- Existing demo pages missing `published` are not auto-published. Review `backend/scripts/publish_demo_pages.py` before using `--apply`.
- Initial demo seed runs once; later deletions are not silently reversed on each restart.

## SEO limitation

The React SPA updates page title, description, Open Graph, and canonical tags client-side. This does not provide the same crawlability as SSR/prerendering. Add a production-domain sitemap after the final domain is known; no placeholder domain is embedded in the archive.
