"""Service-role DB operations — the only modules allowed to touch the client.

Every DB call in the worker goes through a function defined in one of the
modules listed in MODULES below. A test asserts no other module imports the
Supabase client or uses it directly.

Reference: A1 §Python service-role discipline.
"""

from importlib import import_module

MODULES = (
    "app.db.ops.branding",
    "app.db.ops.jobs",
    "app.db.ops.notifications",
    "app.db.ops.devices",
    "app.db.ops.exports",
)

# Ensure modules are importable for the allowlist test.
for _mod in MODULES:
    import_module(_mod)