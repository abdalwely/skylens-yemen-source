"""Authentication lookups; session issuance is handled by the auth route and repository."""
from ..repositories.auth_repository import AuthRepository

async def find_admin_by_email(email: str):
    return await AuthRepository.find_by_email(email)
