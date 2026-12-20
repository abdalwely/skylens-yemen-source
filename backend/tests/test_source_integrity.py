"""Dependency-free structural checks for the backend source tree."""
import ast
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
APP_MAIN = BACKEND / "app" / "main.py"
ENTRYPOINT = BACKEND / "server.py"


def test_application_and_compatibility_entrypoint_exist():
    assert APP_MAIN.is_file()
    assert ENTRYPOINT.is_file()


def test_application_is_valid_python_and_registers_api_router():
    tree = ast.parse(APP_MAIN.read_text(encoding="utf-8"))
    calls = [
        node for node in ast.walk(tree)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Attribute)
        and node.func.attr == "include_router"
    ]
    assert calls, "FastAPI application must register its API router"


def test_legacy_entrypoint_exports_app():
    tree = ast.parse(ENTRYPOINT.read_text(encoding="utf-8"))
    imports_app = any(
        isinstance(node, ast.ImportFrom)
        and node.module == "app.main"
        and any(alias.name == "app" for alias in node.names)
        for node in ast.walk(tree)
    )
    assert imports_app
