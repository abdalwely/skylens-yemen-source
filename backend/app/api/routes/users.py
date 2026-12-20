"""Administrator account management endpoints."""
from fastapi import Depends
from ...core.application import api_router
from ...core.security import get_current_admin
from ...schemas.users import AdminUserCreateBody, AdminUserUpdateBody, AdminUserPasswordBody
from ...services.user_service import list_admin_users, create_admin_user, update_admin_user, reset_admin_password

@api_router.get("/admin/users")
async def admin_list_users(user=Depends(get_current_admin)):
    return await list_admin_users(user)

@api_router.post("/admin/users")
async def admin_create_user(body: AdminUserCreateBody, user=Depends(get_current_admin)):
    return await create_admin_user(body, user)

@api_router.put("/admin/users/{user_id}")
async def admin_update_user(user_id: str, body: AdminUserUpdateBody, user=Depends(get_current_admin)):
    return await update_admin_user(user_id, body, user)

@api_router.post("/admin/users/{user_id}/reset-password")
async def admin_reset_user_password(user_id: str, body: AdminUserPasswordBody, user=Depends(get_current_admin)):
    return await reset_admin_password(user_id, body, user)
