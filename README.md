# Springs Connect

School management for Suzzie Springs Academy. Supabase is the data plane,
a FastAPI service is the compute plane, and one React frontend ships to
Android/iOS (Capacitor), desktop (Tauri), and the browser (PWA).

## Prerequisites

- Node 22 (`.nvmrc`)
- Python 3.12
- Docker Desktop (required by `supabase start`)
- Supabase CLI ([Scoop on Windows](https://supabase.com/docs/guides/local-development/cli/getting-started#install-the-supabase-cli),
  Homebrew on macOS, or a Linux package)

Native builds additionally need Rust (Tauri), JDK 17 + Android Studio
(Android), and Xcode 15+ on macOS (iOS). They are **not** required for the
web quick start below.

## Quick start (web, under 10 minutes)

    npm install                 # root tooling
    npm run install:all         # frontend + backend deps (creates backend/.venv)
    npm run supabase:start      # local Postgres, Auth, Storage, Studio
    cp frontend/.env.example frontend/.env
    cp backend/.env.example backend/.env

    npm run supabase:status     # copy the anon key and service-role key into the .env files

    npm run gen:types           # frontend/src/types/supabase.ts
    npm run dev                 # frontend :5173 + backend :8000

Open http://localhost:5173. Supabase Studio is at http://localhost:54323.

`npm run supabase:status` is a thin wrapper over `supabase status`; if your
CLI version does not expose it, run `supabase status` directly.

### Connect to an existing Supabase cloud project

The quick start above uses a local Supabase stack. To use your hosted project
instead, copy the two env examples as above, then follow
[the cloud setup steps](docs/env.md#connect-to-a-cloud-project). You do not
need Docker or `supabase start` just to run the app against the hosted project.
The CLI is needed only for database migrations and other Supabase CLI tasks.

The first `npm run install:all` writes `frontend/package-lock.json`. Commit it:
CI installs with `npm ci` and fails without it.

## Windows notes

Everything above is cross-platform; no Git Bash or WSL is required.

- `npm run dev` starts the backend with `backend/.venv\Scripts\python.exe`.
- Install the Supabase CLI in PowerShell before using the `supabase:*` scripts:

      scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
      scoop install supabase

- If port 54321–54324 or 5173/8000 is occupied, `supabase start` and Vite
  `strictPort` will fail loudly rather than silently using another port.
- Docker Desktop must be running before `npm run supabase:start`.
- Use `supabase login` rather than `npx supabase login` on Windows. The latter
  can select an incomplete project-local npm wrapper instead of the Scoop CLI.

## Test, lint, typecheck

    npm run test        # vitest + pytest
    npm run lint        # eslint + stylelint + ruff
    npm run typecheck   # tsc --noEmit

## Native builds (optional)

    npm run build:mobile    # vite build + cap sync
    npm run build:desktop   # vite build + tauri build

Native projects (`frontend/android`, `frontend/ios`) are generated, not
committed: `npm --prefix frontend run cap:add:android` (or `cap:add:ios`).
Desktop and mobile builds are not part of the 10-minute quick start.

## Repository layout

    docs/adr/            A1–A7 (normative decisions)
    docs/reviews/        review notes and fix logs
    docs/env.md          every environment variable and where it comes from
    frontend/            React app, foundation modules, design tokens
    backend/             FastAPI compute plane
    supabase/            config, migrations, seed, verify scripts
    scripts/             cross-platform dev scripts (no bash required)

## Documentation

- [Architecture](docs/adr/A1-architecture.md)
- [Permissions](docs/adr/A2-permission-catalog.md)
- [Offline posture](docs/adr/A3-offline-posture.md)
- [School system map](docs/adr/A4-school-system-map.md)
- [Design tokens](docs/adr/A5-design-tokens.md)
- [Inter-domain register](docs/adr/A6-inter-domain-register.md)
- [Repo conventions](docs/adr/A7-repo-conventions.md) — including the
  walk-over test for adding a domain
- [Environment variables](docs/env.md)

## Troubleshooting

- **`supabase gen types` returns nothing** — is `supabase start` running?
- **PWA offline storage fails in the browser** — the host must send
  `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp` (see `docs/env.md`).
- **Login says "not connected yet"** — expected until Phase D wires auth.
