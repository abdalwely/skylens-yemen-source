"""Admin HTTP endpoints; business rules live in the admin service."""
from typing import Any, Dict
from fastapi import Depends, Query
from ...core.application import api_router
from ...core.security import get_current_admin, get_current_editor
from ...schemas.admin import BulkBody
from ...services.admin_service import (
    list_resource, list_resource_page, create_resource, update_resource, delete_resource,
    bulk_resource, update_settings, list_demo_items, set_demo_visibility,
    cleanup_demo, restore_demo,
)

@api_router.get("/admin/{resource}")
async def admin_list(
    resource: str,
    page: int | None = Query(default=None, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    q: str | None = None,
    user=Depends(get_current_admin),
):
    if page is None and q is None:
        return await list_resource(resource)
    return await list_resource_page(resource, page or 1, page_size, q)

@api_router.post("/admin/{resource}")
async def admin_create(resource: str, body: Dict[str, Any], user=Depends(get_current_editor)):
    return await create_resource(resource, body)

@api_router.put("/admin/{resource}/{oid}")
async def admin_update(resource: str, oid: str, body: Dict[str, Any], user=Depends(get_current_editor)):
    return await update_resource(resource, oid, body)

@api_router.delete("/admin/{resource}/{oid}")
async def admin_delete(resource: str, oid: str, user=Depends(get_current_editor)):
    return await delete_resource(resource, oid)

@api_router.post("/admin/{resource}/bulk")
async def admin_bulk(resource: str, body: BulkBody, user=Depends(get_current_editor)):
    return await bulk_resource(resource, body.action, body.ids)

@api_router.put("/admin/settings")
async def admin_update_settings(body: Dict[str, Any], user=Depends(get_current_editor)):
    return await update_settings(body)

@api_router.get("/admin/demo/items")
async def demo_items(user=Depends(get_current_admin)):
    return await list_demo_items()

@api_router.post("/admin/demo/hide-all")
async def demo_hide_all(user=Depends(get_current_editor)):
    return await set_demo_visibility(True)

@api_router.post("/admin/demo/show-all")
async def demo_show_all(user=Depends(get_current_editor)):
    return await set_demo_visibility(False)

@api_router.post("/admin/demo/cleanup")
async def demo_cleanup(user=Depends(get_current_admin)):
    if user.get("role", "admin") != "admin":
        from fastapi import HTTPException
        raise HTTPException(403, "تتطلب إزالة المحتوى التجريبي صلاحية المدير العام")
    return await cleanup_demo()

@api_router.post("/admin/demo/restore")
async def demo_restore(user=Depends(get_current_admin)):
    if user.get("role", "admin") != "admin":
        from fastapi import HTTPException
        raise HTTPException(403, "تتطلب استعادة المحتوى التجريبي صلاحية المدير العام")
    return await restore_demo()
