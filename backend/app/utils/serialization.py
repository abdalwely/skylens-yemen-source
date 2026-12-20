"""Mongo document serialization and UTC clock helpers."""
from datetime import datetime, timezone

def now() -> datetime:
    return datetime.now(timezone.utc)

def to_public(document):
    if not document:
        return {}
    result = dict(document)
    result["id"] = str(result.pop("_id", ""))
    result.pop("password_hash", None)
    return result

def to_public_list(documents):
    return [to_public(document) for document in documents]


def strip_private_storage_metadata(value):
    """Remove private object paths before returning content to public visitors."""
    if isinstance(value, list):
        return [strip_private_storage_metadata(item) for item in value]
    if isinstance(value, dict):
        cleaned = {}
        for key, item in value.items():
            if key.endswith("_original_storage_path") or key.endswith("_original_storage_bucket"):
                continue
            if key in {"original_storage_path", "original_storage_bucket"}:
                continue
            cleaned[key] = strip_private_storage_metadata(item)
        return cleaned
    return value


def to_public_safe(document):
    return strip_private_storage_metadata(to_public(document))


def to_public_list_safe(documents):
    return [to_public_safe(document) for document in documents]
