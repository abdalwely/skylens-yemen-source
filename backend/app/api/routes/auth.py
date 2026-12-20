"""Authentication endpoints and administrator identity lifecycle."""
from datetime import timedelta
from bson import ObjectId
import jwt
import secrets
from fastapi import Depends, HTTPException, Request, Response
from ...core.application import api_router
from ...utils.serialization import now
from ...core.security import (JWT_ALGORITHM, get_jwt_secret, hash_password, verify_password,
    create_access_token, get_current_admin)
from ...schemas.auth import LoginBody, ChangePasswordBody
from ...services.auth_service import find_admin_by_email
from ...repositories.auth_repository import AuthRepository

def cookie_options(request: Request):
    forwarded = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    secure = request.url.scheme == "https" or forwarded == "https"
    return {"httponly": True, "secure": secure, "samesite": "none" if secure else "lax", "path": "/"}


@api_router.post("/auth/login")
async def login(body: LoginBody, request: Request, response: Response):
    email = body.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    ip_identifier = f"ip:{ip}"
    cutoff = now() - timedelta(minutes=15)
    fails = max(
        await AuthRepository.count_recent_attempts(identifier, cutoff),
        await AuthRepository.count_recent_attempts(ip_identifier, cutoff),
    )
    if fails >= 10:
        raise HTTPException(429, "تم تجاوز عدد المحاولات — حاول بعد 15 دقيقة / Too many attempts, retry in 15 minutes")

    user = await find_admin_by_email(email)
    password_ok = bool(user and user.get("is_active", True) is not False and user.get("password_hash") and verify_password(body.password, user["password_hash"]))
    if not password_ok:
        attempt_time = now()
        await AuthRepository.record_attempt(identifier, attempt_time)
        await AuthRepository.record_attempt(ip_identifier, attempt_time)
        raise HTTPException(401, "بيانات الدخول غير صحيحة / Invalid credentials")

    await AuthRepository.clear_attempts(identifier)
    await AuthRepository.clear_attempts(ip_identifier)
    session_id = secrets.token_urlsafe(32)
    refresh_jti = secrets.token_urlsafe(32)
    expires_at = now() + timedelta(days=7)
    await AuthRepository.create_session({"_id": session_id, "user_id": str(user["_id"]),
        "refresh_jti": refresh_jti, "created_at": now(), "expires_at": expires_at, "revoked": False})
    access = create_access_token(str(user["_id"]), email, session_id)
    refresh = jwt.encode({"sub": str(user["_id"]), "type": "refresh", "sid": session_id,
        "jti": refresh_jti, "exp": expires_at}, get_jwt_secret(), algorithm=JWT_ALGORITHM)
    options = cookie_options(request)
    response.set_cookie(key="access_token", value=access, max_age=900, **options)
    response.set_cookie(key="refresh_token", value=refresh, max_age=604800, **options)
    return {"id": str(user["_id"]), "email": email, "name": user.get("name", ""), "role": user.get("role", "admin")}


@api_router.get("/auth/me")
async def me(user=Depends(get_current_admin)):
    return {"id": user["_id"], "email": user["email"], "name": user.get("name", ""), "role": user.get("role", "admin")}


@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    for cookie_name in ("access_token", "refresh_token"):
        token = request.cookies.get(cookie_name)
        if not token:
            continue
        try:
            payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM], options={"verify_exp": False})
            if payload.get("sid"):
                await AuthRepository.revoke_session(payload["sid"])
        except jwt.InvalidTokenError:
            pass
    options = cookie_options(request)
    response.delete_cookie("access_token", path="/", secure=options["secure"], httponly=True, samesite=options["samesite"])
    response.delete_cookie("refresh_token", path="/", secure=options["secure"], httponly=True, samesite=options["samesite"])
    return {"ok": True}


@api_router.post("/auth/refresh")
async def refresh(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(401, "No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh" or not payload.get("sid") or not payload.get("jti"):
            raise HTTPException(401, "Invalid refresh token")
        user_id = ObjectId(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(401, "Invalid refresh token")
    session = await AuthRepository.find_session(payload["sid"])
    expires_at = session.get("expires_at") if session else None
    try:
        session_valid = bool(expires_at and expires_at > now())
    except TypeError:
        session_valid = False
    if (not session or session.get("revoked") or session.get("user_id") != str(user_id)
            or session.get("refresh_jti") != payload["jti"] or not session_valid):
        raise HTTPException(401, "Session expired or revoked")
    user = await AuthRepository.find_by_id(user_id)
    if not user or user.get("is_active", True) is False:
        await AuthRepository.revoke_session(payload["sid"])
        raise HTTPException(401, "User not found or account disabled")
    new_jti = secrets.token_urlsafe(32)
    expires_at = now() + timedelta(days=7)
    rotated = await AuthRepository.rotate_session(payload["sid"], payload["jti"], new_jti, expires_at)
    if rotated.modified_count != 1:
        raise HTTPException(401, "Refresh token already used")
    access = create_access_token(str(user["_id"]), user["email"], payload["sid"])
    refresh_token = jwt.encode({"sub": str(user["_id"]), "type": "refresh", "sid": payload["sid"],
        "jti": new_jti, "exp": expires_at}, get_jwt_secret(), algorithm=JWT_ALGORITHM)
    options = cookie_options(request)
    response.set_cookie(key="access_token", value=access, max_age=900, **options)
    response.set_cookie(key="refresh_token", value=refresh_token, max_age=604800, **options)
    return {"ok": True}




@api_router.post("/auth/change-password")
async def change_password(body: ChangePasswordBody, request: Request, user=Depends(get_current_admin)):
    password_bytes = len(body.new_password.encode("utf-8"))
    if password_bytes < 12 or password_bytes > 72:
        raise HTTPException(400, "كلمة المرور يجب أن تكون بين 12 و72 بايتاً بصيغة UTF-8 / Password must be 12-72 UTF-8 bytes")
    doc = await AuthRepository.find_by_id(ObjectId(user["_id"]))
    if not doc or not doc.get("password_hash") or not verify_password(body.current_password, doc["password_hash"]):
        raise HTTPException(400, "كلمة المرور الحالية غير صحيحة / Current password is wrong")
    await AuthRepository.update_password(doc["_id"], hash_password(body.new_password))
    await AuthRepository.revoke_sessions_for_user(doc["_id"])
    response = Response(content='{"ok":true}', media_type="application/json")
    options = cookie_options(request)
    response.delete_cookie("access_token", path="/", secure=options["secure"], httponly=True, samesite=options["samesite"])
    response.delete_cookie("refresh_token", path="/", secure=options["secure"], httponly=True, samesite=options["samesite"])
    return response


