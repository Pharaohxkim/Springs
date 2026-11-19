# Environment

Everything the app needs to run locally, where each value comes from, and what
must differ before anything is deployed. Copy the examples; never commit `.env`.

In PowerShell, from the repository root:

    Copy-Item frontend\.env.example frontend\.env
    Copy-Item backend\.env.example backend\.env

For a local Supabase stack, start it with `npm run supabase:start` and use the
local values in the examples. For a hosted project, use the cloud setup below.

## Frontend (`frontend/.env`)

| Variable | Local value | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | `http://127.0.0.1:54321` | Local API; use the hosted Project URL for cloud |
| `VITE_SUPABASE_ANON_KEY` | anon key from `supabase status` | Use the hosted project's publishable/anon key for cloud. Public by design; RLS is the boundary |
| `VITE_PLATFORM` | `web` | Hint only; runtime detection wins |
| `VITE_BACKEND_URL` | `http://localhost:8000` | Python compute plane |
| `VITE_SENTRY_DSN` | empty | Phase K |

Vite exposes only `VITE_*` variables to the client. Never put a service-role
key here.

## Backend (`backend/.env`)

| Variable | Local value | Notes |
|---|---|---|
| `ENV` | `development` | `production` enables startup validation |
| `SUPABASE_URL` | `http://127.0.0.1:54321` | Local API; use the same hosted Project URL for cloud |
| `SUPABASE_SERVICE_ROLE_KEY` | service-role key | **Server-only.** Use the hosted project's secret/service-role key for cloud; bypasses RLS |
| `INTERNAL_AUTH_TOKEN` | long random string | Shared secret for Edge Function → Python |
| `CORS_ORIGINS` | JSON array of frontend origins | Must match exactly; no wildcards |

In production the app refuses to start if the service-role key is empty, the
internal token is the development default, or `CORS_ORIGINS` is empty
(`app/config.py::validate_runtime`).

## Connect to a cloud project

1. In the Supabase Dashboard, open your project and go to **Project Settings >
   API**. Copy its **Project URL** and **publishable key** (older projects may
   label this the `anon` key).
2. Put the Project URL in both `frontend/.env` (`VITE_SUPABASE_URL`) and
   `backend/.env` (`SUPABASE_URL`). Put the publishable/anon key only in
   `frontend/.env` (`VITE_SUPABASE_ANON_KEY`).
3. Put the project's **secret/service-role key** in `backend/.env` as
   `SUPABASE_SERVICE_ROLE_KEY` (the backend requires it in production). Never
   put it in a `VITE_*` variable, frontend file, or source control. Do not
   send either key in chat.
4. Replace `INTERNAL_AUTH_TOKEN` in `backend/.env` with a unique random value.
   For example, generate one in PowerShell with:

       node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"

   Keep the value private; it is not a Supabase API key.
5. To apply this repository's migrations to the hosted database, install the
   Supabase CLI (on Windows, use Scoop as described in the README), authenticate
   with `supabase login`, then link and push from the repository root:

       supabase link --project-ref YOUR_PROJECT_REF
       supabase db push

   Find the project ref in the Dashboard URL or project settings. Review the
   pending migrations before pushing. `supabase db push` targets the linked
   cloud project; never use `supabase db reset` against a project containing
   data. This deployment step is separate from setting the app's env values.

Once configured, run the app with `npm run dev`; `supabase start` is only for
the local Docker-based stack.

## Supabase (`supabase/config.toml`)

- `jwt_expiry = 900` (15 min). Short-lived access tokens are what make
  "sign out everywhere" mean something.
- `enable_signup = false`. Accounts are provisioned by administrators; there
  is no public registration path.

Local ports: API `54321`, Postgres `54322`, Studio `54323`, Mailpit `54324`.

## Static hosting (PWA)

SQLite-WASM/OPFS needs cross-origin isolation. The Vite dev and preview
servers set it; the production host must too:

    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: require-corp

Without these headers the browser backend falls back or fails, which is how a
feature works locally and breaks after deploy.

## Secrets

- Local: `.env` files (git-ignored).
- Staging/production: Supabase secrets for Edge Functions; the Python host's
  secret store for the backend. `.env` is never deployed.
- The service-role key rotates independently of the anon key. Rotating it
  requires redeploying the Python service.
