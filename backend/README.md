# Springs Connect — Backend

Compute plane: PDF/XLSX rendering, bulk imports, push notifications.

## Local development

    # From the repo root
    npm run setup:backend
    bash scripts/fetch-fonts.sh     # one-time

    # Start the API
    cd backend && .venv/bin/uvicorn app.main:app --reload --port 8000

    # Start the worker (in another terminal)
    cd backend && .venv/bin/python -m app.jobs.worker

## Environment

Copy `.env.example` to `.env` and fill in the values.

- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — service-role key (bypasses RLS)
- `SUPABASE_DB_URL` — direct Postgres connection (used for LISTEN/NOTIFY)
- `STORAGE_BUCKET` — Supabase storage bucket for exports
- `INTERNAL_AUTH_TOKEN` — bearer token shared with Edge Functions for `/internal/*` routes
- `FCM_*` — optional; leave unset to skip push fan-out

## What runs

- `app.main:app` — FastAPI. Exposes `/health`, `/version`, `/internal/*` (auth-gated). No domain business logic.
- `app.jobs.worker` — Long-lived process. LISTENs on `jobs:queued` and `push:send`, polls every 10s for safety, dispatches to handlers.

## Adding a job kind

1. Create `app/jobs/handlers/<kind>.py` with a class that has `kind: str` and `async run(self, ctx) -> dict`.
2. Register it in `app/jobs/handlers/__init__.py`.
3. The worker picks it up on next restart.

## Adding an import kind

1. Create `app/imports/<kind>.py` with a class implementing `kind`, `label`, `description`, `columns`, `validate_row`, `commit_row`.
2. Register it at module scope.
3. Import it in `app/imports/__init__.py`.

## Deploy

Pushes to `main` trigger `.github/workflows/deploy-backend.yml`. It tests first, then deploys via `flyctl` if `FLY_API_TOKEN` is set in repo secrets.

`fly.toml` defines two processes (`web` and `worker`). Fly runs both.

## Service-role discipline

Every DB write goes through a module in `app/db/ops/`. `tests/test_allowlist.py` enforces it. If you need a new write path, add it to `app/db/ops/` and list it in `MODULES`.