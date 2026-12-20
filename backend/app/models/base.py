"""Base Mongo document model and ObjectId serialization type."""
from typing import Annotated
from bson import ObjectId
from pydantic import BaseModel, Field, ConfigDict, BeforeValidator

def coerce_oid(value):
    return str(value) if isinstance(value, ObjectId) else str(value)

PyObjectId = Annotated[str, BeforeValidator(coerce_oid)]

class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    id: PyObjectId = Field(default_factory=lambda: str(ObjectId()), alias="_id")

    def to_mongo(self):
        return self.model_dump(by_alias=True, exclude_none=True)

    @classmethod
    def from_mongo(cls, document):
        return cls.model_validate(document)
