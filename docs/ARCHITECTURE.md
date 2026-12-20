# SkyLens Yemen — Architecture

## Backend

- `backend/server.py` is the backward-compatible ASGI entry point (`server:app`).
- `backend/app/main.py` assembles FastAPI middleware, the API router, and shutdown handling.
- `core/config.py` loads environment settings; `core/database.py` owns the Mongo client; `core/application.py` owns the FastAPI app/router/logger; `core/constants.py` owns collection mapping and publication filters; `core/security.py` owns JWT/password operations.
- `api/routes/` contains HTTP adapters grouped by public content, authentication, admin, media, backups, and application lifecycle. Route handlers delegate business logic to services.
- `schemas/` contains request payload models for authentication, bulk admin actions, and media deletion. Content CRUD intentionally retains its existing flexible dictionary payloads to avoid rejecting existing content fields.
- `models/` contains Mongo document primitives (`BaseDocument` and `PyObjectId`) used for internal document representation.
- `services/` contains admin CRUD/demo use-cases, authentication, media validation/storage, backup orchestration, and seeding.
- `repositories/` encapsulates database access for admin content, public content, authentication, media, settings, and seed operations.
- `seeds/demo_data.py` contains the unchanged demo fixtures. `backend/seed_data.py` remains a compatibility export.
- `utils/serialization.py` contains Mongo response serialization and UTC time helpers.
- `core/context.py` is retained only as a compatibility facade; new modules import focused dependencies directly.

## Frontend

`frontend/src/features/` owns route-level features: admin, authentication, company, home, locations, media, portfolio, projects, and services. Shared UI remains under `components/`; cross-cutting providers remain under `context/`; common hooks and API helpers remain under `hooks/` and `lib/`. The previous AuthContext path remains as a compatibility re-export.

## Compatibility policy

The refactor preserves existing HTTP methods/paths, handler payload shapes, Mongo collection names, frontend route URLs, environment variable names, Supabase buckets, seed data, and the `server:app` deployment target. No schema migration or visual redesign is introduced.
