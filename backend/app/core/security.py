"""JWT authentication, password hashing and admin bootstrap."""
import os
import re
from datetime import timedelta
import bcrypt
import jwt
from bson import ObjectId
from fastapi import HTTPException, Request, Depends
from .database import db
from .application import logger
from ..utils.serialization import now

JWT_ALGORITHM = "HS256"

def get_jwt_secret():
    secret = os.environ.get("JWT_SECRET", "")
    if len(secret.encode("utf-8")) < 32 or secret.lower().startswith(("replace-with", "change-me", "your-")):
        raise RuntimeError("JWT_SECRET must be a real random secret of at least 32 bytes; replace the example value")
    return secret

def hash_password(password: str) -> str:
    encoded = password.encode("utf-8")
    if len(encoded) < 12 or len(encoded) > 72:
        raise ValueError("Password must be 12-72 UTF-8 bytes for bcrypt")
    return bcrypt.hashpw(encoded, bcrypt.gensalt(rounds=12)).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    try:
        encoded = plain.encode("utf-8")
        return 1 <= len(encoded) <= 72 and bcrypt.checkpw(encoded, hashed.encode("utf-8"))
    except (ValueError, TypeError, AttributeError):
        return False

def create_access_token(user_id: str, email: str, session_id: str) -> str:
    payload = {"sub": user_id, "email": email, "type": "access", "exp": now() + timedelta(minutes=15)}
    if not isinstance(session_id, str) or not session_id:
        raise ValueError("A session id is required for every access token")
    payload["sid"] = session_id
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_admin(request: Request):
    token = request.cookies.get("access_token")
    if not token:
        authorization = request.headers.get("Authorization", "")
        if authorization.startswith("Bearer "):
            token = authorization[7:]
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(401, "Invalid token type")
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")
    try:
        admin_id = ObjectId(payload["sub"])
    except Exception:
        raise HTTPException(401, "Invalid token subject")
    session_id = payload.get("sid")
    if not isinstance(session_id, str) or not session_id:
        raise HTTPException(401, "Session-bound access token required")
    session = await db.auth_sessions.find_one({"_id": session_id, "revoked": {"$ne": True}})
    expires_at = session.get("expires_at") if session else None
    try:
        session_valid = bool(expires_at and expires_at > now())
    except TypeError:
        session_valid = False
    if not session or session.get("user_id") != str(admin_id) or not session_valid:
        raise HTTPException(401, "Session expired or revoked")
    user = await db.admin_profiles.find_one({"_id": admin_id})
    if not user or user.get("is_active", True) is False:
        raise HTTPException(401, "User not found or account disabled")
    user["_id"] = str(user["_id"])
    user.pop("password_hash", None)
    return user

async def get_current_editor(user=Depends(get_current_admin)):
    if user.get("role", "admin") not in {"admin", "editor"}:
        raise HTTPException(403, "لا تملك صلاحية تنفيذ هذه العملية")
    return user


async def seed_admin():
    email = os.environ.get("ADMIN_EMAIL", "").lower().strip()
    password = os.environ.get("ADMIN_PASSWORD", "")
    if not email or not password:
        logger.warning("ADMIN_EMAIL/ADMIN_PASSWORD not set — admin seeding skipped")
        return
    if len(password.encode("utf-8")) < 12 or len(password.encode("utf-8")) > 72 or password.lower().startswith(("replace-with", "change-me", "your-")):
        raise RuntimeError("ADMIN_PASSWORD must be a real 12-72 byte password; replace the example value")
    if email.endswith("@example.com"):
        raise RuntimeError("ADMIN_EMAIL must be changed from the example address")
    existing = await db.admin_profiles.find_one({
        "email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}
    })
    if existing is None:
        await db.admin_profiles.insert_one({"email": email, "password_hash": hash_password(password),
            "name": "Skylens Admin", "role": "admin", "is_active": True, "created_at": now().isoformat()})
        logger.info("Admin seeded: %s", email)


async def get_super_admin(user=Depends(get_current_admin)):
    """Require the administrator role for account, backup and destructive system operations."""
    if user.get("role", "admin") != "admin":
        raise HTTPException(403, "تتطلب هذه العملية صلاحية المدير العام")
    return user
