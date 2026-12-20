"""Dependency-free structural regression tests for the refactor."""
import ast
import json
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
PROJECT = BACKEND.parent

def collect_routes():
    found = []
    for path in (BACKEND / "app").rglob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for decorator in node.decorator_list:
                if (isinstance(decorator, ast.Call) and isinstance(decorator.func, ast.Attribute)
                    and isinstance(decorator.func.value, ast.Name) and decorator.func.value.id == "api_router"):
                    found.append({"method": decorator.func.attr.upper(), "path": ast.literal_eval(decorator.args[0])})
    return sorted(found, key=lambda item: (item["path"], item["method"]))

def test_api_route_contract_is_unchanged():
    expected = json.loads((BACKEND / "tests/api_route_contract.json").read_text(encoding="utf-8"))
    assert collect_routes() == expected

def test_no_duplicate_route_method_pairs():
    routes = collect_routes()
    pairs = [(item["method"], item["path"]) for item in routes]
    assert len(pairs) == len(set(pairs))

def test_legacy_asgi_entrypoint_is_preserved():
    source = (BACKEND / "server.py").read_text(encoding="utf-8")
    assert "from app.main import app" in source

def test_frontend_alias_imports_resolve():
    source_root = PROJECT / "frontend" / "src"
    missing = []
    for file in source_root.rglob("*"):
        if file.suffix not in {".js", ".jsx", ".ts", ".tsx"}:
            continue
        text = file.read_text(encoding="utf-8")
        for spec in __import__("re").findall(r"(?:from|import)\s+['\"]([^'\"]+)['\"]", text):
            if spec == "./<feature>":
                continue
            if spec.startswith("@/"):
                target = source_root / spec[2:]
            elif spec.startswith("."):
                target = (file.parent / spec).resolve()
            else:
                continue
            candidates = [target.with_suffix(ext) for ext in (".js", ".jsx", ".ts", ".tsx", ".json")]
            candidates += [target / "index.js", target / "index.jsx"]
            if not any(candidate.exists() for candidate in candidates):
                missing.append((str(file.relative_to(source_root)), spec))
    assert not missing, missing


def test_backend_layers_are_real_modules():
    app = BACKEND / "app"
    required = [
        app / "core/config.py", app / "core/database.py", app / "core/application.py",
        app / "core/constants.py", app / "models/base.py", app / "schemas/auth.py",
        app / "schemas/admin.py", app / "schemas/media.py", app / "services/admin_service.py",
        app / "services/media_service.py", app / "services/backup_service.py",
        app / "services/backup_engine/common.py", app / "services/backup_engine/storage.py",
        app / "services/backup_engine/validation.py", app / "services/backup_engine/archive.py",
        app / "services/backup_engine/database.py", app / "services/backup_engine/restore.py",
        app / "services/backup_engine/catalog.py", app / "services/backup_engine/jobs.py",
        app / "repositories/admin_repository.py", app / "repositories/content_repository.py",
        app / "repositories/auth_repository.py", app / "repositories/media_repository.py",
        app / "schemas/users.py", app / "services/user_service.py",
        app / "repositories/settings_repository.py", app / "seeds/demo_data.py",
    ]
    assert all(path.is_file() and path.stat().st_size > 80 for path in required)

def test_route_modules_do_not_use_wildcard_context_imports():
    routes = BACKEND / "app" / "api" / "routes"
    offenders = []
    for path in routes.glob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module and node.module.endswith("core.context"):
                if any(alias.name == "*" for alias in node.names):
                    offenders.append(str(path))
    assert not offenders, offenders

def test_startup_seed_hook_is_registered():
    source = (BACKEND / "app/api/routes/lifecycle.py").read_text(encoding="utf-8")
    assert '@app.on_event("startup")' in source
    assert "await seed_admin()" in source
    assert "await seed_demo_if_needed()" in source

def test_sensitive_local_files_are_excluded_by_gitignore_policy():
    """Local-only credentials/backups may exist in a working copy, but are ignored by Git."""
    ignore_file = PROJECT / ".gitignore"
    assert ignore_file.is_file()
    rules = {
        line.strip()
        for line in ignore_file.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    }
    assert "memory/test_credentials.md" in rules
    assert "backups/" in rules


def test_authentication_context_is_not_a_self_reexport():
    source = (PROJECT / "frontend/src/features/authentication/context/AuthContext.jsx").read_text(encoding="utf-8")
    assert "createContext" in source and "export function AuthProvider" in source
    assert 'from "@/features/authentication/context/AuthContext"' not in source

def test_http_route_modules_delegate_persistence_to_repositories_or_services():
    routes = BACKEND / "app/api/routes"
    for name in ["public.py", "auth.py", "admin.py", "media.py", "backups.py", "users.py"]:
        source = (routes / name).read_text(encoding="utf-8")
        assert "from ...core.database import db" not in source, name
