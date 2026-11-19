# A1 — Architecture Decision Record

Status: Accepted
Date: 2026-11-07
Supersedes: none
Related: A2, A3, A7

## Context

Springs Connect v1 was built domain-by-domain with foundation decisions
inferred after the fact. The result was patched infrastructure (offline,
permissions, exports) and a v1 freeze contract that documents the patches
instead of preventing them. This ADR fixes the foundation before any domain
is designed.

## Decision

Use Supabase as the data plane and a Python service as the compute plane.
Wrap the same React frontend in Capacitor (mobile) and Tauri (desktop).
Ship a PWA build for browser access as a fallback.

## Topology

    ┌────────────────────────────────────────────┐
    │ React + TS frontend (Vite)                 │
    │ ├─ Capacitor target  (Android, iOS)        │
    │ ├─ Tauri target      (Windows, macOS, Linux)│
    │ └─ Web target        (PWA, Safari/Chrome)  │
    │                                            │
    │ OfflineStore factory per target:           │
    │ ├─ @capacitor-community/sqlite             │
    │ ├─ tauri-plugin-sql (SQLite)               │
    │ └─ @sqlite.org/sqlite-wasm (OPFS)          │
    └──────────────────┬─────────────────────────┘
                       │ Supabase JS (user JWT)
                       ▼
    ┌────────────────────────────────────────────┐
    │ Supabase                                   │
    │ ├─ Auth                                    │
    │ ├─ Postgres + RLS + RPCs                   │
    │ ├─ Realtime                                │
    │ ├─ Storage                                 │
    │ └─ Edge Functions (Deno)                   │
    └──────────────────┬─────────────────────────┘
                       │ HTTP (service role, scoped)
                       ▼
    ┌────────────────────────────────────────────┐
    │ Python compute plane (FastAPI)             │
    │ ├─ PDF (WeasyPrint)                        │
    │ ├─ XLSX (openpyxl)                         │
    │ ├─ Bulk import (pandas)                    │
    │ ├─ Scheduled jobs (APScheduler)            │
    │ ├─ Image processing (Pillow)               │
    │ └─ (later) ML / OCR                        │
    └────────────────────────────────────────────┘

## Data flow patterns

### Pattern 1 — Interactive read/write (synchronous)

Client → Supabase client → RPC or view read → back to client.
No Python involved. Target latency: <300ms p95.

### Pattern 2 — Async job (background)

Client → insert `jobs` row (status='queued') → `pg_notify('jobs:queued')`
     → Python worker picks up (`FOR UPDATE SKIP LOCKED`)
     → writes result row + storage object
     → `pg_notify('jobs:done', id)`
     → client realtime subscription receives completion
     → client fetches result via signed URL.

Any task expected to exceed ~10s uses this pattern. No synchronous
Python call from the client.

### Pattern 3 — Edge Function for short sync bridges

Client → Supabase Edge Function → Python HTTP (timeout 10s) → return.
Used only for the rare short task that needs Python but not a queue
(e.g. format validation feedback on a small upload). Not used for PDFs.

### Pattern 4 — Scheduled

`pg_cron` → insert `jobs` row → Python worker → writes result.
Used for nightly aggregates, retention cleanup, scheduled reports.

## Service boundaries

| Concern | Owner |
|---|---|
| Auth, session, JWT | Supabase |
| Row authorization | Supabase RLS + `has_permission()` |
| Realtime | Supabase Realtime |
| Object storage | Supabase Storage |
| Short RPCs (<10s) | Postgres functions |
| Long jobs (>10s) | Python worker |
| File rendering (PDF/XLSX) | Python |
| Heavy import parsing | Python |
| Image processing | Python |
| Push fan-out | Edge Function → FCM/APNs |
| Scheduled jobs | pg_cron + Python worker |
| Cross-device awareness | Supabase tables + Realtime |
| Client cache + offline | Local OfflineStore |
| Design system | Frontend |

## Python service-role discipline

Python uses a Supabase service-role key. That bypasses RLS. The discipline:

1. Every DB write goes through a named function in `backend/db/ops/<domain>.py`.
   No ad-hoc `table(...).insert(...)` calls elsewhere in the codebase.
2. Each `ops` function is registered in `backend/db/ops/__init__.py::ALLOWLIST`.
   A test asserts nothing outside the allowlist calls the DB client.
3. Every write sets `performed_by = 'system:<job_name>'` on audit-aware tables.
4. Reads are similarly scoped, though reads are less sensitive.
5. The Python service is never exposed to the internet except via its own
   auth (a bearer token held by Edge Functions and Supabase pg_net).
   No public endpoint runs admin ops without that token.

Phase C moves this from policy to enforcement in the database: a dedicated
`compute_worker` Postgres role with `INSERT` only on `jobs`/`audit` and
`EXECUTE` only on allowlisted `SECURITY DEFINER` functions, insert-only audit
tables, and a typed actor (`actor_type` + `actor_id`) instead of a
`'system:<job>'` string. Until that lands, the allowlist is a test, not a
boundary — a compromised worker can still write anything the service key can.

## Storage layout

Single Supabase Storage bucket: `suzzie-springs-documents`.

Path conventions, one prefix per domain (locked at domain registration):

    attendance/{term_id}/register-{register_id}.pdf
    attendance/{term_id}/summary.pdf
    assessment/report-cards/{term_id}/{student_id}.pdf
    assessment/exports/{exam_id}.xlsx
    supplementary/receipts/{payment_id}.pdf
    supplementary/splits/{split_id}.pdf
    supplementary/activity-exports/{activity_id}.csv
    finance/receipts/{payment_id}.pdf
    finance/statements/{student_id}/{term_id}.pdf
    finance/exports/{scope}.xlsx
    communication/attachments/{message_id}/{attachment_id}.{ext}
    identity/profile-photos/{profile_id}.{ext}
    _foundation/branding/{asset}.{ext}   (school logo, letterhead)
    _foundation/templates/{template}.html (PDF templates)

RLS on storage: each prefix has a policy matching the domain's read rules.
Writes to `_foundation/` are admin-only. Everything else is written by
Python (service role) or by the owning domain's RPCs.

## Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Tables | `<domain_prefix>_<entity_plural>` | `finance_invoices`, `attendance_registers` |
| Enums | `<domain>_<entity>_<attr>` | `finance_payment_status` |
| Enum values | snake_case | `pending_confirmation` |
| Columns | snake_case | `created_at`, `school_id` |
| Foreign keys | `<entity>_id` | `student_id`, `register_id` |
| Booleans | `is_<adjective>`, `has_<noun>`, `can_<verb>` | `is_system`, `has_snapshot`, `can_edit` |
| Timestamps | `_at` suffix | `submitted_at`, `revoked_at` |
| Date columns | `_on` suffix | `enrolled_on`, `exited_on` |
| Indexes | `<table>_<cols>_idx` or `<table>_<semantic>_uniq` | `finance_invoices_student_term_uniq` |
| Constraints | `<table>_<semantic>_check` | `finance_payment_mpesa_tx_required_check` |
| Triggers | `<table>_<action>` | `finance_invoices_touch_updated_at` |
| Functions (helpers) | verb_noun | `compute_invoice_balance` |
| Functions (RPCs) | verb_noun, no prefix | `record_finance_payment` |
| Permissions | `<domain>.<entity>.<action>` | `finance.invoice.confirm` |
| Events | `<domain>.<entity>.<past_tense>` | `attendance.register.submitted` |
| React hooks | `use<Entity>` | `useFinanceInvoices` |
| React components | PascalCase, suffix by kind | `InvoiceStatusBadge`, `RecordPaymentSheet` |
| React pages | `<Feature>Page.tsx` | `AdminInvoicesPage.tsx` |

## Versioning

| Artifact | Version scheme | Bump rule |
|---|---|---|
| Foundation | semver, tagged in git | Breaking = major |
| Domain contract | semver, in the freeze doc header | Breaking = major |
| Permission catalog | semver, exported as a const | Any change = bump (additive = minor) |
| DB migration | `<UTC timestamp>_<domain>_<slug>.sql` | Unique, never edited once applied |
| API (Postgres functions) | No separate version — contract lives in the freeze doc | — |

Domain version bumps follow the rules already established in v1 freeze docs:
additive exports and non-breaking schema = minor; behaviour change or
enum rename or arithmetic change = major, with migration path and downstream
audit.

## Deploy targets

| Target | Host | Notes |
|---|---|---|
| Supabase | Supabase Cloud (Pro) | Postgres, Auth, Realtime, Storage, Edge Functions |
| Python | Fly.io (1GB; 512MB is tight once WeasyPrint renders a report card with images and pandas parses a term's XLSX) | One API process + one worker process; scale workers separately |
| Capacitor builds | Play Store + App Store | EAS-style CI via GitHub Actions |
| Tauri builds | Direct download (signed), auto-update via Tauri updater | Windows/macOS first, Linux later |
| PWA | Vercel / Netlify, same Vite build | Fallback for browsers |
| Error tracking | Sentry (frontend + Python) | — |

## Non-goals (deliberately out of scope)

- Multi-tenant (one school per deployment)
- Multi-currency in finance (v1 freezes KES)
- Custom backend beyond the Python compute plane
- Desktop-native UI (Tauri wraps the same React app)
- Real-time collaborative editing (only edit-awareness signals)

## Consequences

Positive:
- Each concern has exactly one owner.
- Domains add data, RPCs, pages, adapters, and permission strings — no
  infrastructure.
- Python's boundaries are narrow and auditable.

Negative / accepted costs:
- Three build targets to maintain.
- Two runtime environments to observe (Supabase + Python).
- Service-role key must be guarded in Python code discipline (not in DB
  policy) — mitigated by allowlist tests.