"""Persistence operations for administrator identities and login attempts."""
import re
from ..core.database import db

class AuthRepository:
    @staticmethod
    async def find_by_email(email: str):
        normalized = str(email or "").strip()
        return await db.admin_profiles.find_one({
            "email": {"$regex": f"^{re.escape(normalized)}$", "$options": "i"}
        })

    @staticmethod
    async def find_by_id(admin_id):
        return await db.admin_profiles.find_one({"_id": admin_id})

    @staticmethod
    async def count_recent_attempts(identifier: str, cutoff):
        return await db.login_attempts.count_documents({"identifier": identifier, "created_at": {"$gt": cutoff}})

    @staticmethod
    async def record_attempt(identifier: str, created_at):
        return await db.login_attempts.insert_one({"identifier": identifier, "created_at": created_at})

    @staticmethod
    async def clear_attempts(identifier: str):
        return await db.login_attempts.delete_many({"identifier": identifier})

    @staticmethod
    async def update_password(admin_id, password_hash: str):
        return await db.admin_profiles.update_one({"_id": admin_id}, {"$set": {"password_hash": password_hash}})

    @staticmethod
    async def list_users():
        return await db.admin_profiles.find({}).sort([("created_at", 1), ("email", 1)]).to_list(None)

    @staticmethod
    async def insert_user(document: dict):
        result = await db.admin_profiles.insert_one(document)
        return await db.admin_profiles.find_one({"_id": result.inserted_id})

    @staticmethod
    async def update_user(admin_id, changes: dict):
        return await db.admin_profiles.update_one({"_id": admin_id}, {"$set": changes})

    @staticmethod
    async def count_active_admins():
        return await db.admin_profiles.count_documents({"is_active": {"$ne": False}, "$or": [{"role": "admin"}, {"role": {"$exists": False}}]})

    @staticmethod
    async def create_session(document: dict):
        await db.auth_sessions.insert_one(document)

    @staticmethod
    async def find_session(session_id: str):
        return await db.auth_sessions.find_one({"_id": session_id})

    @staticmethod
    async def rotate_session(session_id: str, old_jti: str, new_jti: str, expires_at):
        return await db.auth_sessions.update_one(
            {"_id": session_id, "refresh_jti": old_jti, "revoked": {"$ne": True}},
            {"$set": {"refresh_jti": new_jti, "expires_at": expires_at}},
        )

    @staticmethod
    async def revoke_session(session_id: str):
        return await db.auth_sessions.update_one({"_id": session_id}, {"$set": {"revoked": True}})

    @staticmethod
    async def revoke_sessions_for_user(user_id):
        return await db.auth_sessions.update_many({"user_id": str(user_id), "revoked": {"$ne": True}}, {"$set": {"revoked": True}})
