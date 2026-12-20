"""Admin bulk-operation request payload."""
from typing import List
from pydantic import BaseModel

class BulkBody(BaseModel):
    action: str
    ids: List[str]
