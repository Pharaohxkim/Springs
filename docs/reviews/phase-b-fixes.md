# Phase B fixes — what changed

Date: 2026-11-07
Scope: the first-run failures and Phase A contradictions listed in
`phase-b-scaffold-review.md`, plus the A5 contrast patch.

## Design system

- **Palette patched in all three places** (`A5`, `index.css`, `tokens.ts`):
  added `--brass-ink` #7A5220 and `--brass-ink-hover` #6E4A1B for text;
  `--ink-faint` raised to #6E665B (4.94:1) with `--ink-disabled` #8B8378 kept
  for the exempt case; `--line-input` #857A65 for form boundaries;
  `--state-warn` separated to #8A5720; `--brass-print` for CMYK. `--brass`
  is now documented as non-text.
- **`tokens.ts` is the typed source**, and `tokens.test.ts` fails if a colour
  drifts from `index.css` or if Tailwind references a missing variable.
  Tailwind's spacing/type/radius/motion scales import from `tokens.ts`.
- **Tailwind defaults fixed**: `borderColor.DEFAULT`, `ringColor.DEFAULT`,
  `outlineColor.DEFAULT`, `divideColor`, `placeholderColor`, `accentColor`,
  `caretColor` — a bare `border` is now `--line`, not ink.
- **Fraunces optical sizing** is automatic instead of pinned at `opsz 144`;
  added `--text-stamp` (12px, 0.08em).
- **Motion**: shake-on-error removed; press no longer claims a shadow
  collapse; navigation is fade + 8px rise, not a full slide.

## Login and shell

- `LoginPage` is now **Springs ID + password** (mono, uppercase, format
  hint, `autocomplete="username"`, "Forgot your ID?"), with the staff
  sign-in link as secondary. No email as the primary path.
- `Crest` moved from `App.tsx` to `foundation/design/Crest.tsx`; pages no
  longer import the shell (also enforced by lint).
- `@/lib/supabase` added as the single client re-export, with session
  persistence disabled (the session belongs to D2, not local storage).

## Configuration

- `package.json`: removed the unused `react-query-persist-client` and
  `@capacitor/preferences`; added the Radix primitives A5 requires
  (checkbox, radio-group, slider, avatar, progress) plus
  `@capacitor/app` and `@capacitor/network`; `build` now runs
  `tsc --noEmit`; added `lint:css`.
- `tsconfig`: includes `vitest.config.ts`; `vite-env.d.ts` types the VITE
  variables so `import.meta.env` is not `any`.
- `eslint.config.js`: the broken extglob domain rule replaced with explicit
  per-domain deep-import patterns; pages cannot import `@/app`; domains
  cannot import `@supabase/supabase-js`; permission string literals are
  banned outside the catalog; config files are excluded from type-aware
  linting so `eslint .` does not fail on files outside a TS project.
- `vite.config.ts`: cross-origin isolation on preview as well as dev;
  `sourcemap: 'hidden'`; build target ES2020 for older Android WebViews.
- `index.html` + `manifest.webmanifest`: installable PWA shell,
  `color-scheme: light`, theme colour, apple icons.
- `playwright.config.ts` and `e2e/` so `npm run e2e` does not fail.
- `.stylelintrc.json` bans literal colours outside `src/index.css`.

## Backend

- `config.py`: development defaults so tests and a fresh clone can import
  the app; `validate_runtime()` refuses to start in production with dev
  secrets; configurable `CORS_ORIGINS`.
- `main.py`: CORS middleware with an explicit origin list; lifespan calls
  the production validation.
- `health.py`: `/health` liveness and `/health/ready` with a configuration
  check (DB/worker checks land in Phase J).
- `test_allowlist.py`: detects `import supabase` as well as
  `from supabase import ...`, reads UTF-8, and fails on stale allowlist
  entries.

## Scripts and CI

- Cross-platform `scripts/py.mjs` (runs the venv interpreter),
  `scripts/setup-backend.mjs`, `scripts/gen-types.mjs` (creates the output
  directory, falls back to `npx`). `scripts/gen-types.sh` removed.
- Root `npm run dev` works on Windows; `lint` now includes ruff;
  `test:backend` no longer uses a Unix-only path.
- CI: backend job has the env it needs; migrations job uses `psql` with
  `ON_ERROR_STOP` instead of `supabase db execute`; frontend job runs
  stylelint and typecheck. Native builds stay on tags (A7 updated to match).
- Supabase config: `jwt_expiry = 900`; `enable_signup = false`.

## Assets

- Generated `frontend/src-tauri/icons/*` (32/128/256/512, `.ico`, `.icns`)
  and `frontend/public/icons/*` (192/512/maskable) from a script
  (`scripts/make-icons.py`), so `tauri build` no longer fails on missing
  icons. The crest itself is still the placeholder.
- Tauri CSP allows the Vite dev server (`localhost:5173`, `ws:`), so HMR
  works under `tauri dev`.
- Capacitor encryption flags are off until Phase E implements the
  Keystore-derived key; leaving them on without a secret makes the plugin
  refuse requests.

## Documentation

- `docs/adr/A5-design-tokens.md` revised to 1.1.0 (contrast contract,
  Springs-ID login, print rules, token pipeline).
- `docs/adr/A1-architecture.md`: migration naming, 1GB compute instance,
  and an honest note that service-role enforcement becomes a DB role in
  Phase C.
- `docs/adr/A7-repo-conventions.md`: timestamped migrations, the CI split,
  real lint rules, token pipeline.
- `docs/env.md` added; `README.md` rewritten for Windows, Docker, env setup
  and the real quick-start order.

## Still open (not changed here)

These are decisions, not mechanical fixes:

1. **A2 scope**: "v0 global for everything" conflicts with stream/subject/
   self scopes the first ported domains need. Recommend the scope-resolver
   registry (foundation dispatches by `scope_kind`; domains register SQL
   resolvers) and fail closed until a resolver exists.
2. **A3 local schema**: `cache_entities` and `outbox` need `user_id`;
   `session_cache` must leave SQLite for Keystore/Keychain storage;
   sensitivity must be server-declared; add `idempotency_key` and
   `depends_on`; decide the cash-at-the-gate policy.
3. **A4 ownership**: `school_profile` is claimed by Domain 0 (matrix) and
   Domain 11 (numbering table). Pick one before Domain 0 is built.
4. **A6 arrows**: `D-01`/`D-05` read consumer -> provider; `D-10`/`D-11`
   read provider -> consumer. Pick one convention and rewrite.
5. **Service-role enforcement**: the DB role, insert-only audit and typed
   actor land in Phase C.
6. **PWA service worker**: the manifest is installable, but precache and
   offline shell need `vite-plugin-pwa` (or a hand-written worker) — Phase E.

## Verification

Dependency installation could **not** complete in this environment:
`registry.npmjs.org` accepted connections but stalled mid-body (`curl` returned
HTTP 200 with `time_total` pinned to the 40s cap; `npm install` spent ~20
minutes resolving without creating `node_modules`). No lockfile was produced,
so the JS toolchain could not be run here.

What was verified statically:

- All JSON configs parse (`package.json` x2, `tauri.conf.json`,
  `capabilities/default.json`, `manifest.webmanifest`, `.stylelintrc.json`,
  `.prettierrc`).
- Python sources compile (`python -m compileall backend/app backend/tests`).
- Node scripts pass `node --check` (`py.mjs`, `setup-backend.mjs`,
  `gen-types.mjs`).
- Icon containers are valid (`icon.icns` magic, `.ico` and PNGs written).

Run these after `npm install` succeeds:

    cd frontend
    npm install                 # also writes package-lock.json — commit it
    npm run typecheck
    npm run lint
    npm run lint:css
    npm run test:run
    npm run build:web

    cd ..
    npm run setup:backend
    npm run lint:backend
    npm run test:backend

`npm ci` in CI requires the committed `frontend/package-lock.json`; that is the
one manual step the network block left behind.
