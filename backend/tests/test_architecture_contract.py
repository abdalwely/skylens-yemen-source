"""Dependency-free structural regression tests for the modularized backend."""
import ast
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
ROUTES = BACKEND / "app" / "api" / "routes"
EXPECTED_ROUTES = {
    (item["method"], item["path"])
    for item in __import__("json").loads((BACKEND / "tests" / "api_route_contract.json").read_text(encoding="utf-8"))
}


def discovered_routes():
    found = set()
    for file in ROUTES.glob("*.py"):
        if file.name == "__init__.py":
            continue
        tree = ast.parse(file.read_text(encoding="utf-8"), filename=str(file))
        for node in tree.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for decorator in node.decorator_list:
                if not isinstance(decorator, ast.Call) or not isinstance(decorator.func, ast.Attribute):
                    continue
                if not isinstance(decorator.func.value, ast.Name) or decorator.func.value.id != "api_router":
                    continue
                method = decorator.func.attr.upper()
                path = ast.literal_eval(decorator.args[0])
                found.add((method, path))
    return found


def test_all_original_api_routes_are_preserved():
    assert discovered_routes() == EXPECTED_ROUTES


def test_legacy_asgi_entrypoint_is_preserved():
    source = (BACKEND / "server.py").read_text(encoding="utf-8")
    assert "from app.main import app" in source
    assert "__all__ = [\"app\"]" in source


def test_route_composition_and_seed_lifecycle_are_present():
    main = (BACKEND / "app" / "main.py").read_text(encoding="utf-8")
    router = (BACKEND / "app" / "api" / "router.py").read_text(encoding="utf-8")
    seed = (ROUTES / "seed.py").read_text(encoding="utf-8")
    assert "app.include_router(router)" in main
    assert "from .routes import auth, lifecycle, public, media, backups, users, admin" in router
    lifecycle = (ROUTES / "lifecycle.py").read_text(encoding="utf-8")
    assert '@app.on_event("startup")' in lifecycle
    assert "await seed_admin()" in lifecycle


def test_frontend_local_imports_resolve_after_feature_reorganization():
    import re

    frontend = BACKEND.parent / "frontend"
    src = frontend / "src"
    pattern = re.compile(r"(?:\bfrom\s*|\bimport\s*\(|\brequire\s*\()(['\"])([^'\"]+)\1")
    unresolved = []
    for file in src.rglob("*"):
        if file.suffix not in {".js", ".jsx", ".ts", ".tsx"}:
            continue
        source = re.sub(r"(?m)^\s*//.*$", "", file.read_text(encoding="utf-8"))
        for match in pattern.finditer(source):
            specifier = match.group(2)
            if specifier.startswith("@/"):
                target = src / specifier[2:]
            elif specifier.startswith("."):
                target = (file.parent / specifier).resolve()
            else:
                continue
            candidates = [target, Path(str(target) + ".js"), Path(str(target) + ".jsx"),
                          Path(str(target) + ".ts"), Path(str(target) + ".tsx"),
                          Path(str(target) + ".css"), target / "index.js", target / "index.jsx"]
            if not any(candidate.exists() for candidate in candidates):
                unresolved.append((str(file.relative_to(frontend)), specifier))
    assert unresolved == []


def test_backup_staging_directory_is_writable_on_serverless_hosts():
    backup_common = (BACKEND / "app" / "services" / "backup_engine" / "common.py").read_text(encoding="utf-8")
    assert 'Path("/tmp/skylens-backups")' in backup_common
    assert 'BACKEND_DIR / "backups"' in backup_common
    assert "from ..media_service import storage_config" in backup_common


def test_api_router_is_included_once_from_application_composition_root():
    includes = []
    for file in (BACKEND / "app").rglob("*.py"):
        source = file.read_text(encoding="utf-8")
        if "include_router(" in source:
            includes.append(file.relative_to(BACKEND / "app").as_posix())
    assert includes == ["main.py"]
