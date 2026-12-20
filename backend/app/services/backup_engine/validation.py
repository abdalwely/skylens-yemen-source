"""Read-only validation for legacy JSON and complete ZIP archives."""
from .common import *
from .storage import _safe_archive_media_path
from .jobs import report_progress


def validate_backup_payload(payload: dict) -> dict:
    if not isinstance(payload, dict):
        raise HTTPException(400, "ملف النسخة الاحتياطية غير صالح")
    version = payload.get("format_version", 0)
    if version not in (0, 1, 2):
        raise HTTPException(400, "إصدار ملف النسخة الاحتياطية غير مدعوم")
    integrity = payload.get("integrity")
    if version >= 2:
        if not isinstance(integrity, dict) or integrity.get("algorithm") != "sha256" or not integrity.get("digest"):
            raise HTTPException(400, "بيانات التحقق من سلامة النسخة الاحتياطية مفقودة")
        unsigned_payload = dict(payload)
        unsigned_payload.pop("integrity", None)
        canonical = json_util.dumps(unsigned_payload, ensure_ascii=False, json_options=json_util.CANONICAL_JSON_OPTIONS, sort_keys=True)
        actual_digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
        if not secrets.compare_digest(str(integrity["digest"]), actual_digest):
            raise HTTPException(400, "فشل التحقق من سلامة النسخة الاحتياطية؛ قد يكون الملف تالفاً أو معدلاً")
    current_db = os.environ.get("DB_NAME", "").strip()
    backup_db = str(payload.get("db_name") or "").strip()
    if current_db and backup_db and current_db != backup_db:
        raise HTTPException(409, "هذه النسخة تخص قاعدة بيانات مختلفة؛ أوقفت الاستعادة لحماية البيانات")
    data = payload.get("collections")
    if not isinstance(data, dict):
        raise HTTPException(400, "قسم collections غير صالح")
    validated = {}
    for key, collection_name in BACKUP_COLLECTIONS.items():
        docs = data.get(key)
        # Admin profiles are included for audit/history in new archives but are
        # never restored. Older JSON snapshots may not contain this collection.
        if key == "admin_profiles" and docs is None:
            docs = []
        if not isinstance(docs, list):
            raise HTTPException(400, f"بيانات المجموعة {key} مفقودة أو غير صالحة")
        cleaned = []
        seen_ids = set()
        for index, source in enumerate(docs):
            if not isinstance(source, dict):
                raise HTTPException(400, f"سجل غير صالح في المجموعة {key} عند الفهرس {index}")
            document = copy.deepcopy(source)
            raw_id = document.get("_id")
            if raw_id is None:
                raise HTTPException(400, f"سجل بلا _id في المجموعة {key} عند الفهرس {index}")
            if isinstance(raw_id, str) and re.fullmatch(r"[0-9a-fA-F]{24}", raw_id):
                document["_id"] = ObjectId(raw_id)
            elif isinstance(raw_id, dict) and set(raw_id) == {"$oid"} and re.fullmatch(r"[0-9a-fA-F]{24}", str(raw_id["$oid"])):
                document["_id"] = ObjectId(raw_id["$oid"])
            elif not isinstance(raw_id, ObjectId):
                raise HTTPException(400, f"معرّف _id غير صالح في المجموعة {key} عند الفهرس {index}")
            identity = str(document["_id"])
            if identity in seen_ids:
                raise HTTPException(400, f"معرّف مكرر داخل المجموعة {key}: {identity}")
            seen_ids.add(identity)
            cleaned.append(document)
        slugs = [str(document.get("slug")) for document in cleaned if document.get("slug")]
        if len(slugs) != len(set(slugs)):
            raise HTTPException(400, f"توجد Slugs مكررة في المجموعة {key}")
        validated[collection_name] = cleaned

    for collection_name in ("site_settings", "seed_meta"):
        keys = [str(document.get("key")) for document in validated[collection_name] if document.get("key")]
        if len(keys) != len(set(keys)):
            raise HTTPException(400, f"توجد مفاتيح مكررة في المجموعة {collection_name}")

    # Refuse restores that would recreate broken parent/child relationships or lock out admins.
    countries = {document.get("slug") for document in validated["countries"] if document.get("slug")}
    cities = {document.get("slug"): document for document in validated["cities"] if document.get("slug")}
    for city in validated["cities"]:
        country_slug = city.get("country_slug")
        if country_slug and country_slug not in countries:
            raise HTTPException(400, f"المدينة {city.get('slug')} تشير إلى دولة غير موجودة في النسخة")
    for collection_name in ("portfolio_items", "projects"):
        for item in validated[collection_name]:
            city_slug = item.get("city_slug")
            country_slug = item.get("country_slug")
            city = cities.get(city_slug) if city_slug else None
            if city_slug and not city:
                raise HTTPException(400, f"العنصر {item.get('slug')} يشير إلى مدينة غير موجودة في النسخة")
            if country_slug and country_slug not in countries:
                raise HTTPException(400, f"العنصر {item.get('slug')} يشير إلى دولة غير موجودة في النسخة")
            if city and country_slug and city.get("country_slug") and city["country_slug"] != country_slug:
                raise HTTPException(400, f"العنصر {item.get('slug')} يربط مدينة بدولة غير مطابقة")

    # Current admin accounts are intentionally preserved during every restore.
    # Therefore archived administrator records are not a prerequisite for restore.
    return validated

def validate_zip_archive(content: bytes, *, include_media_content: bool = True):
    """Validate ZIP paths, entry sizes, manifest and every payload hash before restore.

    Validation-only callers can skip retaining media payloads in memory; restore callers
    keep the default so the existing restore contract remains unchanged.
    """
    if not content or len(content) > 1024 * 1024 * 1024:
        raise HTTPException(413, "حجم ملف ZIP غير صالح أو يتجاوز الحد المسموح")
    try:
        archive = zipfile.ZipFile(io.BytesIO(content), "r")
    except (zipfile.BadZipFile, OSError):
        raise HTTPException(400, "ملف ZIP تالف أو غير صالح")
    with archive:
        infos = archive.infolist()
        if len(infos) > 10000:
            raise HTTPException(400, "تحتوي النسخة على عدد ملفات يتجاوز الحد المسموح")
        names = set()
        uncompressed_total = 0
        for info in infos:
            name = info.filename
            mode = (info.external_attr >> 16) & 0xFFFF
            file_type = stat.S_IFMT(mode)
            if (not name or "\x00" in name or name in names or name.startswith(("/", "\\")) or "\\" in name
                    or posixpath.normpath(name) != name or any(part in ("", ".", "..") for part in name.split("/"))
                    or stat.S_ISLNK(mode) or (file_type not in (0, stat.S_IFREG)) or (info.flag_bits & 0x1)):
                raise HTTPException(400, "تحتوي النسخة على مسار أو مدخل ZIP غير آمن أو مشفر")
            names.add(name)
            uncompressed_total += info.file_size
            if info.file_size > 1024 * 1024 * 1024 or uncompressed_total > 2 * 1024 * 1024 * 1024:
                raise HTTPException(413, "الحجم غير المضغوط للنسخة يتجاوز الحد المسموح")
        if "manifest.json" not in names or "database/collections.json" not in names:
            raise HTTPException(400, "ملف manifest أو بيانات قاعدة البيانات مفقود من النسخة")
        if any(name not in {"manifest.json", "database/collections.json"} and not name.startswith("previews/") for name in names):
            raise HTTPException(400, "تحتوي النسخة على ملفات خارج مسارات قاعدة البيانات والمعاينات المعتمدة")
        try:
            manifest = json_util.loads(archive.read("manifest.json"))
        except Exception:
            raise HTTPException(400, "ملف manifest.json غير قابل للقراءة")
        if (not isinstance(manifest, dict) or manifest.get("format") != "skylens-yemen-backup"
                or manifest.get("format_version") != 1 or manifest.get("media_bucket") != "skylens-media"
                or manifest.get("database_file") != "database/collections.json"):
            raise HTTPException(409, "صيغة النسخة الاحتياطية أو مخزن المعاينات غير متوافق")
        checksums = manifest.get("checksums")
        if not isinstance(checksums, dict):
            raise HTTPException(400, "قائمة بصمات SHA-256 مفقودة")
        expected_names = set(checksums) | {"manifest.json"}
        if names != expected_names:
            raise HTTPException(400, "محتويات ZIP لا تطابق قائمة الملفات المسجلة في Manifest")
        checksum_total = max(1, len(checksums))
        for checksum_index, (name, expected) in enumerate(checksums.items(), start=1):
            if name not in names or not isinstance(expected, str) or not re.fullmatch(r"[0-9a-f]{64}", expected):
                raise HTTPException(400, "بصمة ملف مفقودة أو غير صالحة في Manifest")
            digest = hashlib.sha256()
            with archive.open(name, "r") as member:
                while True:
                    chunk = member.read(1024 * 1024)
                    if not chunk:
                        break
                    digest.update(chunk)
            actual = digest.hexdigest()
            report_progress(15 + int(45 * checksum_index / checksum_total), "validation_checksums",
                            f"التحقق من بصمات الملفات ({checksum_index}/{checksum_total}).",
                            completed=checksum_index, total=checksum_total)
            if not secrets.compare_digest(actual, expected):
                raise HTTPException(400, f"فشل التحقق من SHA-256 للملف: {name}")
        media_files = manifest.get("media_files")
        if not isinstance(media_files, list):
            raise HTTPException(400, "قائمة ملفات المعاينة في Manifest غير صالحة")
        media_archive_names = set()
        media_paths_seen = set()
        media_total = max(1, len(media_files))
        for media_index, item in enumerate(media_files, start=1):
            if not isinstance(item, dict) or not _safe_archive_media_path(item.get("path")):
                raise HTTPException(400, "مسار ملف معاينة غير صالح داخل Manifest")
            if item["path"] in media_paths_seen:
                raise HTTPException(400, "يوجد مسار معاينة مكرر داخل Manifest")
            media_paths_seen.add(item["path"])
            archive_path = item.get("archive_path")
            expected_path = f"previews/{item['path']}"
            if not isinstance(archive_path, str) or archive_path != expected_path or archive_path not in names:
                raise HTTPException(400, "ملف معاينة مفقود أو مساره لا يطابق Manifest")
            declared_size = item.get("size")
            if not isinstance(declared_size, int) or isinstance(declared_size, bool) or declared_size < 0:
                raise HTTPException(400, f"حجم ملف المعاينة غير صالح في Manifest: {item['path']}")
            media_bytes = archive.read(archive_path)
            if declared_size != len(media_bytes):
                raise HTTPException(400, f"حجم ملف المعاينة لا يطابق Manifest: {item['path']}")
            ext = Path(item["path"]).suffix.lower()
            max_file_bytes = 25 * 1024 * 1024 if ext in {".mp4", ".mov", ".webm"} else 8 * 1024 * 1024
            if len(media_bytes) > max_file_bytes:
                raise HTTPException(413, f"يتجاوز ملف المعاينة الحد المعتمد: {item['path']}")
            if not valid_file_signature(ext, media_bytes):
                raise HTTPException(400, f"توقيع ملف المعاينة غير متوافق مع امتداده: {item['path']}")
            media_archive_names.add(archive_path)
            report_progress(62 + int(18 * media_index / media_total), "validation_media",
                            f"فحص ملفات المعاينة ({media_index}/{media_total}).",
                            completed=media_index, total=media_total)
        if media_archive_names != {name for name in names if name.startswith("previews/")}:
            raise HTTPException(400, "توجد ملفات معاينة غير مسجلة في Manifest أو مفقودة منه")
        if manifest.get("archive_entries") != len(names) - 1:
            raise HTTPException(400, "عدد مدخلات ZIP لا يطابق Manifest")
        report_progress(82, "validation_database", "فحص بنية بيانات قاعدة البيانات والعلاقات.")
        try:
            payload = json_util.loads(archive.read("database/collections.json"))
        except Exception:
            raise HTTPException(400, "بيانات قاعدة البيانات داخل ZIP غير قابلة للقراءة")
        validated = validate_backup_payload(payload)
        archive_media_paths = {item["path"] for item in media_files}
        referenced_media = set()
        for collection_documents in validated.values():
            for document in collection_documents:
                referenced_media.update(collect_public_storage_refs(document))
        missing_media = sorted(path for bucket, path in referenced_media if bucket == "skylens-media" and path not in archive_media_paths)
        if missing_media:
            raise HTTPException(400, "النسخة ناقصة: توجد مراجع لملفات معاينة غير موجودة داخل ZIP: " + ", ".join(missing_media[:20]))
        database_file_bytes = archive.read("database/collections.json")
        if manifest.get("database_size_bytes") != len(database_file_bytes):
            raise HTTPException(400, "حجم ملف قاعدة البيانات لا يطابق Manifest")
        if manifest.get("media_file_count") != len(media_files):
            raise HTTPException(400, "عدد ملفات المعاينة لا يطابق Manifest")
        if manifest.get("total_media_bytes") != sum(item.get("size", -1) for item in media_files):
            raise HTTPException(400, "إجمالي أحجام المعاينات لا يطابق Manifest")
        if manifest.get("total_uncompressed_bytes") != len(database_file_bytes) + manifest.get("total_media_bytes", -1):
            raise HTTPException(400, "إجمالي حجم محتويات النسخة لا يطابق Manifest")
        expected_counts = manifest.get("collections")
        if not isinstance(expected_counts, dict):
            raise HTTPException(400, "إحصاءات المجموعات في Manifest غير صالحة")
        for key in BACKUP_COLLECTIONS:
            if expected_counts.get(key) != len(validated[BACKUP_COLLECTIONS[key]]):
                raise HTTPException(400, f"عدد السجلات في Manifest لا يطابق بيانات المجموعة: {key}")
        current_db = os.environ.get("DB_NAME", "").strip()
        backup_db = str(manifest.get("db_name") or payload.get("db_name") or "").strip()
        if current_db and backup_db and current_db != backup_db:
            raise HTTPException(409, "هذه النسخة تخص قاعدة بيانات مختلفة؛ أوقفت الاستعادة لحماية البيانات")
        report_progress(96, "validation_final", "اكتمل فحص بنية النسخة ومحتوياتها.")
        media_content = ([(item["path"], archive.read(item["archive_path"])) for item in media_files]
                         if include_media_content else [])
        return manifest, validated, media_content
