"""User-management use cases and administrator safety rules."""
import re
from bson import ObjectId
from fastapi import HTTPException
from ..core.security import hash_password
from ..utils.serialization import now
from ..repositories.auth_repository import AuthRepository


def require_user_manager(user):
    if user.get("role", "admin") != "admin":
        raise HTTPException(403, "لا تملك صلاحية إدارة المستخدمين")


def serialize_admin_user(doc):
    return {
        "id": str(doc.get("_id", doc.get("id", ""))),
        "email": doc.get("email", ""),
        "name": doc.get("name", ""),
        "role": doc.get("role", "admin"),
        "is_active": doc.get("is_active", True),
        "created_at": doc.get("created_at", ""),
        "updated_at": doc.get("updated_at", ""),
    }


def parse_user_id(user_id: str):
    try:
        return ObjectId(user_id)
    except Exception:
        raise HTTPException(400, "معرّف المستخدم غير صالح")


async def list_admin_users(user):
    require_user_manager(user)
    return [serialize_admin_user(item) for item in await AuthRepository.list_users()]


async def create_admin_user(body, user):
    require_user_manager(user)
    email = body.email.strip().lower()
    name = body.name.strip()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise HTTPException(422, "البريد الإلكتروني غير صالح")
    if not name:
        raise HTTPException(422, "اسم المستخدم مطلوب")
    if len(body.password.encode("utf-8")) < 12 or len(body.password.encode("utf-8")) > 72:
        raise HTTPException(422, "كلمة المرور يجب أن تكون بين 12 و72 بايتاً بصيغة UTF-8")
    if body.role not in {"admin", "editor"}:
        raise HTTPException(422, "الدور غير صالح")
    if await AuthRepository.find_by_email(email):
        raise HTTPException(409, "البريد الإلكتروني مستخدم بالفعل")
    document = {"email": email, "name": name, "role": body.role, "is_active": True,
                "password_hash": hash_password(body.password), "created_at": now().isoformat()}
    return serialize_admin_user(await AuthRepository.insert_user(document))


async def update_admin_user(user_id: str, body, user):
    require_user_manager(user)
    target_id = parse_user_id(user_id)
    target = await AuthRepository.find_by_id(target_id)
    if not target:
        raise HTTPException(404, "المستخدم غير موجود")
    changes = body.model_dump(exclude_unset=True)
    if "email" in changes:
        email = str(changes["email"] or "").strip().lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise HTTPException(422, "البريد الإلكتروني غير صالح")
        duplicate = await AuthRepository.find_by_email(email)
        if duplicate and str(duplicate.get("_id")) != str(target_id):
            raise HTTPException(409, "البريد الإلكتروني مستخدم بالفعل")
        changes["email"] = email
    if "name" in changes:
        changes["name"] = str(changes["name"] or "").strip()
        if not changes["name"]:
            raise HTTPException(422, "اسم المستخدم مطلوب")
    if "role" in changes and changes["role"] not in {"admin", "editor"}:
        raise HTTPException(422, "الدور غير صالح")
    is_self = str(target_id) == str(user.get("_id"))
    if is_self and (changes.get("role", target.get("role", "admin")) != "admin" or changes.get("is_active", True) is False):
        raise HTTPException(409, "لا يمكنك تعطيل حسابك أو إزالة صلاحية المدير عن نفسك")
    removing_admin = target.get("role", "admin") == "admin" and (changes.get("role") not in (None, "admin") or changes.get("is_active") is False)
    if removing_admin and await AuthRepository.count_active_admins() <= 1:
        raise HTTPException(409, "لا يمكن تعطيل أو تخفيض صلاحية آخر مدير عام")
    invalidate_sessions = (
        ("is_active" in changes and changes["is_active"] is False and target.get("is_active", True) is not False)
        or ("role" in changes and changes["role"] != target.get("role", "admin"))
        or ("email" in changes and changes["email"] != target.get("email"))
    )
    changes["updated_at"] = now().isoformat()
    await AuthRepository.update_user(target_id, changes)
    if invalidate_sessions:
        await AuthRepository.revoke_sessions_for_user(target_id)
    return serialize_admin_user(await AuthRepository.find_by_id(target_id))


async def reset_admin_password(user_id: str, body, user):
    require_user_manager(user)
    target_id = parse_user_id(user_id)
    if not await AuthRepository.find_by_id(target_id):
        raise HTTPException(404, "المستخدم غير موجود")
    if len(body.new_password.encode("utf-8")) < 12 or len(body.new_password.encode("utf-8")) > 72:
        raise HTTPException(422, "كلمة المرور يجب أن تكون بين 12 و72 بايتاً بصيغة UTF-8")
    await AuthRepository.update_password(target_id, hash_password(body.new_password))
    await AuthRepository.revoke_sessions_for_user(target_id)
    return {"ok": True}
