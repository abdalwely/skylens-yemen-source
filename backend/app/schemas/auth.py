"""Authentication request payloads."""
from pydantic import BaseModel, Field, EmailStr

class LoginBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)

class ChangePasswordBody(BaseModel):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=1, max_length=256)
