# A7 — Repo & Module Conventions

Status: Accepted
Date: 2026-11-07
Related: A1, A2, A3, A5

## Purpose

Everything a contributor needs to know about where code goes, how it is
named, what it may import, and how it is built. Enforced by lint and CI,
not by convention alone.

## Directory structure

    springs/
    ├── docs/
    │   ├── adr/                         (A1–A7 live here)
    │   ├── inter-domain-register.md     (A6, updated per domain)
    │   └── freeze/                      (per-domain freeze docs)
    ├── frontend/
    │   ├── src/
    │   │   ├── app/                     (routing, providers, shell)
    │   │   ├── foundation/              (everything pre-domain)
    │   │   │   ├── auth/
    │   │   │   ├── permissions/
    │   │   │   ├── offline/
    │   │   │   ├── sync/
    │   │   │   ├── realtime/
    │   │   │   ├── notifications/
    │   │   │   ├── documents/
    │   │   │   ├── imports/
    │   │   │   ├── design/
    │   │   │   ├── session/
    │   │   │   └── device/
    │   │   ├── domains/
    │   │   │   ├── identity/            (Domain 0)
    │   │   │   ├── academic/            (Domain 1)
    │   │   │   ├── people/              (Domain 2)
    │   │   │   ├── teaching/            (Domain 3)
    │   │   │   ├── assessment/          (Domain 4)
    │   │   │   ├── attendance/          (Domain 5)
    │   │   │   ├── supplementary/       (Domain 6)
    │   │   │   ├── finance/             (Domain 7)
    │   │   │   ├── communication/       (Domain 8)
    │   │   │   ├── operations/          (Domain 9)
    │   │   │   ├── analytics/           (Domain 10)
    │   │   │   └── settings/            (Domain 11)
    │   │   ├── shared/                  (cross-domain UI, small)
    │   │   ├── pages/                   (route pages — thin)
    │   │   └── types/                   (generated + ambient)
    │   ├── public/
    │   ├── capacitor.config.ts
    │   ├── tauri.conf.json
    │   ├── vite.config.ts
    │   └── package.json
    ├── src-tauri/                       (Tauri Rust shell)
    ├── backend/
    │   ├── app/
    │   │   ├── api/                     (FastAPI routers)
    │   │   ├── jobs/                    (job handlers)
    │   │   ├── render/                  (PDF, XLSX, CSV)
    │   │   ├── db/ops/                  (service-role DB functions — allowlisted)
    │   │   ├── templates/               (Jinja2 for PDF)
    │   │   └── config.py
    │   ├── tests/
    │   └── pyproject.toml
    ├── supabase/
    │   ├── migrations/                  (numbered SQL)
    │   ├── seed/                        (dev + test fixtures)
    │   └── tests/                       (verify_*.sql per domain)
    ├── scripts/                         (build, generate types, etc.)
    └── README.md

## Domain folder anatomy

Every domain folder has the same shape. This is the template; deviations
require an entry in the domain freeze doc.

    domains/<name>/
    ├── index.ts                 (public barrel — the only import surface)
    ├── types.ts                 (or types/ — entities, DTOs, enums)
    ├── data/                    (raw data access — queries, mutations)
    ├── hooks/                   (React Query hooks)
    ├── components/              (domain-specific UI)
    ├── rules/                   (pure functions — arithmetic, validation)
    ├── adapters/                (sync adapter, export/import adapters)
    ├── pages/                   (route pages owned by the domain)
    ├── readiness.ts             (readiness slice + checks)
    ├── permissions.ts           (permission strings this domain owns)
    ├── storage.ts               (storage prefix constants)
    ├── version.ts               (DOMAIN_VERSION const)
    └── __tests__/

## Import rules (enforced by ESLint `import/no-restricted-paths`)

1. **Domains import only from:**
   - Their own folder (any depth)
   - `@/foundation/*` (the pre-domain infrastructure)
   - `@/shared/*` (small shared UI helpers)
   - The **barrel** (`index.ts`) of another domain — never a deep path
   - `@/lib/supabase` (the single client re-export)
   - `@/types/*` (generated types)

2. **Domains must never import from:**
   - Another domain's `data/`, `hooks/`, `components/`, `rules/`, `adapters/`,
     `pages/`, `readiness.ts`, `permissions.ts`, `storage.ts`, or `version.ts`
   - `@/app/*` (the shell is not a dependency of domains)
   - `@/pages/*` (route pages live at the app layer, not in domains)
   - `@/domains/<other>/...` anything other than `index.ts`

3. **Foundation imports nothing from `@/domains/*`.** If it needs domain
   data, the domain registers itself with the foundation via a
   registration function called at app boot.

4. **`@/shared/*` is deliberately small.** Only cross-domain UI that is not
   a primitive and not a domain concern (e.g. a generic filter bar, a
   generic pagination control). Adding to `shared/` requires an ADR note.

5. **`@/app/*` may import from domains and foundation.** It wires them
   together. It is the composition root.

6. **Pages in `@/pages/*` are thin.** They import a domain's page component
   and the route metadata. Business logic lives in the domain.

## Barrel rules

Every domain's `index.ts`:

- Re-exports types explicitly (`export type { X } from './types'`)
- Re-exports hooks explicitly (no `export *`)
- Re-exports components explicitly
- Re-exports rules explicitly
- Re-exports the readiness slice and checks
- Re-exports constants (`SSA_SCHOOL_ID` re-export, storage prefix, version)
- **Never** re-exports from `data/`, `adapters/`, or `pages/`

Explicit exports are intentional: they make the public API auditable.

## File naming

| Kind | Convention | Example |
|---|---|---|
| React component | `PascalCase.tsx` | `InvoiceStatusBadge.tsx` |
| React page | `PascalCasePage.tsx` | `AdminInvoicesPage.tsx` |
| React hook | `useThing.ts` | `useFinanceInvoices.ts` |
| Pure function module | `camelCase.ts` | `computeInvoicePreview.ts` |
| Data access module | `camelCase.data.ts` | `invoices.data.ts` |
| Types module | `camelCase.types.ts` | `finance.types.ts` |
| Adapter module | `camelCase.adapter.ts` | `finance.sync.adapter.ts` |
| Test | `*.test.ts` / `*.test.tsx` | `invoices.data.test.ts` |
| SQL migration | `YYYYMMDDHHMMSS_domain_slug.sql` | `20261107153000_finance.sql` |
| SQL verify | `verify_domain.sql` | `verify_finance.sql` |
| Python module | `snake_case.py` | `render_invoice_pdf.py` |
| Python test | `test_snake_case.py` | `test_render_invoice_pdf.py` |

## Test co-location

- Unit tests live next to the file (`computeInvoicePreview.ts` /
  `computeInvoicePreview.test.ts`).
- Integration tests (domain + sync adapter + stub server) live in
  `__tests__/` inside the domain.
- End-to-end tests live in `frontend/e2e/` (Playwright), one folder per
  domain.
- SQL verification lives in `supabase/tests/verify_<domain>.sql`.
- Python tests live in `backend/tests/`.

## Migration naming and workflow

- Filename: `<UTC timestamp>_<domain>_<slug>.sql` (Supabase CLI convention),
  unique across the whole repo. Timestamps, not sequential numbers: two
  domains built in parallel cannot collide, and the CLI already orders them.
- Every migration must be idempotent-safe only for `CREATE OR REPLACE` and
  `IF NOT EXISTS`; structural changes are non-idempotent by design and must
  be applied exactly once.
- Once a migration is applied to any shared environment, it is frozen.
  Corrections are a new migration.
- Destructive DDL (drop column, drop table, type change) requires review and
  a written note in the PR; it is never folded into a feature migration.
- Every domain ships at least: one schema migration, one seed migration,
  one `verify_<domain>.sql`.
- Type generation runs after each migration:
  `npm run gen:types` regenerates `frontend/src/types/supabase.ts`.
  Never hand-edit that file.

## Build targets

Three build outputs from one frontend source:

| Target | Command | Output | Uses |
|---|---|---|---|
| Web (PWA) | `npm run build:web` | `frontend/dist/` | SQLite-WASM offline backend |
| Capacitor (Android/iOS) | `npm run build:mobile` | Android/iOS native | Capacitor SQLite offline backend |
| Tauri (desktop) | `npm run build:desktop` | `.dmg`/`.exe`/`.AppImage` | Tauri SQL offline backend |

A `VITE_PLATFORM` env var selects the backend at boot. The platform check
in `frontend/foundation/offline/factory.ts` also detects runtime (Tauri vs
Capacitor vs browser) so the env var is a hint, not a requirement.

CI does not build all three targets on every pull request: a Rust toolchain,
an Android SDK and a macOS runner on every push is 20–40 minutes of pipeline
for changes that rarely touch native code. Pull requests build web, run both
test suites, and verify migrations; Android builds on PRs that touch mobile
code; iOS and Tauri build on tags and release branches. A broken build on any
target still blocks the release.

## Lint rules (enforced in CI)

- Import boundaries (A7 §Import rules) — ESLint `import/no-restricted-paths`
- No `any` in `src/foundation/**` and `src/domains/**` (allowed in tests only)
- No string literal used as a permission — must use `PERMISSIONS.*`
  (enforced by `no-restricted-syntax`; the catalog directory is exempt)
- Domains never import `@supabase/supabase-js`; the client is reached only
  through `@/lib/supabase` inside the offline repository
- No `console.log` in production code (allowed in dev with `import.meta.env.DEV` guard)
- Pages import domain barrels only; pages never import the shell (`@/app`)
- CSS: no literal colours in component CSS; token variables only.
  `src/index.css` is the one exempt file (it defines the variables)
- TSDoc on exported foundation symbols — planned, not yet enforced

## Contract surfaces

The following are compatibility promises. Breaking them requires a version
bump of the owning artifact:

| Surface | Where it lives | Bump rule |
|---|---|---|
| Domain barrel exports | `domains/*/index.ts` | Per domain contract (A4 §Versioning) |
| Permission catalog | `foundation/permissions/catalog.ts` | Any change bumps `PERMISSION_CATALOG_VERSION` |
| Design tokens | `foundation/design/tokens.ts` (projection of A5) | Minor for add, major for removal; `tokens.test.ts` enforces parity with `index.css` |
| Foundation public API | `foundation/*/index.ts` | Semver |
| Offline schema version | `foundation/offline/migrations/` | Monotonic; every change is a migration |
| Postgres RPC signatures | Migration files | Breaking requires domain major bump |
| Storage path conventions | A1 §Storage layout | Breaking requires cross-domain audit |

## CI pipeline

    1. Install
    2. Lint (eslint + stylelint + ruff)
    3. Typecheck (tsc --noEmit)
    4. Unit tests (vitest + pytest, including token drift)
    5. Build web
    6. Migration apply to ephemeral Supabase + run verify_*.sql
    7. Playwright e2e (smoke only — full suite on tag)
    8. Bundle-size budget check (added with the first domain page)
    9. Storybook/Ladle build (added with the first primitives)

Native builds (Capacitor sync, Tauri) run on tags and on PRs that touch
native configuration, not on every push.

Every step is blocking. No step may be skipped without an `--allow-fail`
flag and a comment in the PR.

## Pre-commit hooks (local)

- Lint staged files
- Typecheck changed files
- Format (prettier)
- No secret patterns (gitleaks)
- Migration file: timestamp prefix present and filename unique

## The "walk over" test

A new domain is considered easy to add only if adding it requires editing:

- `domains/<name>/` (new folder, full domain)
- One line in `app/routes.ts` (route table entry)
- One line in `app/nav.ts` (nav entry, permission-gated)
- One line in `foundation/offline/adapters.ts` (sync adapter import + register)
- One line in `foundation/health/registry.ts` (readiness slice registration)
- `supabase/migrations/<timestamp>_<name>_*.sql` (schema + RPCs + seed + verify)
- `docs/freeze/DOMAIN_<n>_FROZEN.md` (freeze doc)
- One update to `docs/adr/A6-inter-domain-register.md`

Nothing in `foundation/*`, `app/*` beyond the registrations, or any other
domain needs to change. If it does, the foundation is incomplete and must
be fixed before the new domain proceeds.

## Versioning

- Repo itself: no version.
- Frontend: `package.json` version, bumped on every release.
- Backend: `pyproject.toml` version.
- Foundation: tagged in git (`foundation-vX.Y.Z`).
- Every domain: `DOMAIN_VERSION` const + freeze doc header.

## README contract

A fresh clone must be runnable in under 10 minutes following the README.
The README must document:

- Prerequisites (Node, Rust for Tauri, JDK for Android, Xcode for iOS,
  Supabase CLI, Python)
- `make install` and what it does
- `make dev` (runs frontend + backend + supabase local)
- `make test` (runs all tests)
- `make types` (regenerates Supabase types)
- Environment setup (link to `docs/env.md`)
- How to add a new domain (links to A7 walk-over test)