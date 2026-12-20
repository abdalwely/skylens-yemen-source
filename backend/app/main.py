"""ASGI application assembly with existing route and middleware behavior."""
import os
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from .core.application import app
from .api.router import router
from .core.database import close_database

app.include_router(router)

_allowed_origins = [origin.strip().rstrip("/") for origin in os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3100,http://127.0.0.1:3100").split(",") if origin.strip()]
if "*" in _allowed_origins:
    raise RuntimeError("CORS_ORIGINS must list explicit origins when credentialed admin cookies are enabled")

@app.middleware("http")
async def protect_cookie_mutations(request: Request, call_next):
    if request.method not in {"GET", "HEAD", "OPTIONS"} and request.url.path.startswith("/api/"):
        origin = request.headers.get("origin")
        fetch_site = request.headers.get("sec-fetch-site", "").lower()
        if origin and origin.rstrip("/") not in _allowed_origins:
            return JSONResponse(status_code=403, content={"detail": "Cross-origin request rejected"})
        if not origin and fetch_site == "cross-site":
            return JSONResponse(status_code=403, content={"detail": "Cross-site request rejected"})
    return await call_next(request)

app.add_middleware(CORSMiddleware, allow_credentials=True,
    allow_origins=_allowed_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With"])

@app.on_event("shutdown")
async def shutdown_db_client():
    # Background backup/restore jobs use the shared MongoDB client. Stop and
    # settle them before closing that client so cancellation state is durable.
    from .services.backup_engine.jobs import shutdown_job_coordinator
    await shutdown_job_coordinator(grace_period=20.0)
    await close_database()
