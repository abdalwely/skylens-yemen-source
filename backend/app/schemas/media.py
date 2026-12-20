"""Media-management request payloads."""
from pydantic import BaseModel

class StorageDeleteBody(BaseModel):
    bucket: str
    path: str
