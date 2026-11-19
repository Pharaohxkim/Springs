import ast
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent.parent / "app"
OPS_ROOT = APP_ROOT / "db" / "ops"


def test_no_supabase_client_outside_ops() -> None:
    violations: list[str] = []
    for path in APP_ROOT.rglob("*.py"):
        # Allow: config, db/client (the factory), db/ops (all modules),
        # and jobs/handlers/send_push.py (auth-adjacent, documented).
        if OPS_ROOT in path.parents:
            continue
        if path.name == "config.py":
            continue
        if path == APP_ROOT / "db" / "__init__.py":
            continue

        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module == "supabase":
                violations.append(f"{path}: imports from supabase")
    assert not violations, (
        "Supabase client imports found outside app/db/ops/:\n"
        + "\n".join(violations)
    )


def test_all_ops_modules_are_importable() -> None:
    from app.db.ops import MODULES
    import importlib

    for mod in MODULES:
        importlib.import_module(mod)