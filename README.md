# SkyLens Yemen

Bilingual aerial portfolio and media showcase with a FastAPI/MongoDB backend and React/CRACO frontend.

## Setup

- Backend: see `README_AR.md`; configure `backend/.env` from `.env.example`, install `backend/requirements.txt`, then run `uvicorn server:app`.
- Frontend: configure `frontend/.env`, install with `yarn install --frozen-lockfile`, then run `yarn dev` or `yarn build`.
- Deployment: see `docs/DEPLOYMENT.md`.

## Data and storage safety

- New media is uploaded once to the public `skylens-media` bucket.
- `skylens-backups` is a separate private bucket for database backup archives only.
- Database backups include content records and media references, not image/video binary objects.
- New pages default to drafts. Existing legacy demo-page publication can be reviewed with `backend/scripts/publish_demo_pages.py` (dry-run by default).
- Demo seed data is a one-time bootstrap; explicit demo restoration remains available in the admin panel.
- Existing database indexes are never dropped automatically. Review `backend/scripts/migrate_slug_indexes.py` before applying an index migration.

## Verification limits

Run the backend checks from `backend` using `python -m compileall -q .` and `python -m pytest -q -o required_plugins="" -o addopts=""`. A production React build and live MongoDB/Supabase integration must still be verified in the deployment/test environment; they were not run while preparing this archive.
