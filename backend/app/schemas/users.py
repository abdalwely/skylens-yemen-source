"""Administrator account management request payloads."""
from typing import Optional
from pydantic import BaseModel, Field

class AdminUserCreateBody(BaseModel):
    email: str
    name: str
    password: str = Field(min_length=1, max_length=256)
    role: str = "editor"

class AdminUserUpdateBody(BaseModel):
    email: Optional[str] = None
    name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None

class AdminUserPasswordBody(BaseModel):
    new_password: str = Field(min_length=1, max_length=256)
