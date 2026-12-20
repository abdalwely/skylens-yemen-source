"""Safely publish unchanged legacy demo pages whose published field is missing.

Dry-run by default. Use --apply only after reviewing the candidate output and
creating a verified backup. Pages edited by an administrator are skipped.
"""
import argparse
import asyncio
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.constants import SEED_KEY
from app.core.database import db
from app.seeds.demo_data import DEMO_PAGES

COMPARE_FIELDS = ("title_ar", "title_en", "body_ar", "body_en")


async def main(apply: bool) -> None:
    marker = await db.seed_meta.find_one({"key": SEED_KEY})
    if not marker:
        print(f"SKIPPED: seed marker {SEED_KEY!r} is missing; no records were changed")
        return

    candidates = []
    skipped = []
    for seed in DEMO_PAGES:
        current = await db.page_contents.find_one({"slug": seed["slug"]})
        if not current:
            skipped.append((seed["slug"], "record not found"))
            continue
        if current.get("published") is not None:
            skipped.append((seed["slug"], "published is already set"))
            continue
        if current.get("is_demo") not in (None, True):
            skipped.append((seed["slug"], "record is not marked as demo"))
            continue
        if any(current.get(field) != seed.get(field) for field in COMPARE_FIELDS):
            skipped.append((seed["slug"], "content differs from the canonical demo seed; possible administrator edit"))
            continue
        candidates.append(seed["slug"])

    print(f"Seed marker: {SEED_KEY}")
    print(f"Safe candidates: {candidates or 'none'}")
    for slug, reason in skipped:
        print(f"SKIPPED {slug}: {reason}")
    if not apply:
        print("Dry run only. No database records were changed. Review and back up before --apply.")
        return

    updated = 0
    for seed in DEMO_PAGES:
        if seed["slug"] not in candidates:
            continue
        query = {
            "slug": seed["slug"],
            "published": None,
            "is_demo": {"$in": [None, True]},
            **{field: seed.get(field) for field in COMPARE_FIELDS},
        }
        result = await db.page_contents.update_one(query, {"$set": {
            "published": True,
            "is_demo": True,
            "sort_order": seed.get("sort_order", 0),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }})
        updated += result.modified_count
        if result.modified_count != 1:
            print(f"SKIPPED {seed['slug']}: record changed after preview")
    print(f"Published {updated} unchanged demo page(s).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="Apply updates after reviewing the dry run")
    args = parser.parse_args()
    asyncio.run(main(args.apply))
