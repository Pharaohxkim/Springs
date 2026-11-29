# Domain 2 — People — Part 2.4: Student import wizard — FROZEN

**Status:** Frozen at **v1.0.0** (Part 2.4)
**Frozen on:** 2026-11-22
**Freeze authority:** Springs Connect v2 architecture

## What this means

Part 2.4 adds the student CSV import wizard. This is the first domain part
that crosses into the Python compute plane (FastAPI + worker). The import
framework already existed in `backend/app/imports/registry.py` — Part 2.4
adds the HTTP surface, storage bucket, per-row RPC, async job handler, and
the four-step UI wizard.

## Verified invariants

### Backend
- FastAPI router `/imports/*` with 4 endpoints (preview, commit, batch read,
  batch list). Auth via `_require_user` FastAPI dependency reading
  `Authorization: Bearer <Supabase-user-JWT>`.
- New bucket `suzzie-springs-imports` with RLS scoped to
  `foundation.import.execute`.
- `import_batches` extended with `file_path`, `file_bytes`, and `running`
  status. Column names, indexes, RLS on the table unchanged.
- Per-row RPC `people_import_student_row(p_payload jsonb) → uuid` composes
  student insert + stream assignment + guardian resolution/link in one
  transaction. Requires `people.student.import` + `.create` and (if
  guardian columns present) `people.guardian.create` + `.link`.
- Job handler `commit_import` reads the stored CSV, validates + commits each
  row via the importer definition, updates `import_batches` on completion,
  emits a notification to the initiating user.

### Frontend
- Wizard route `/people/students/import`, 4 steps (Upload → Map → Preview →
  Run).
- Client-side CSV header transform: parse headers, allow per-column mapping
  to canonical keys, rewrite header line before sending.
- Client-side CSV template generation with sample rows.
- Client-side error report CSV download.

### Importer definition
`StudentsImport` extended from 6 to 24 columns. Required: `first_name`,
`last_name`, `date_of_birth`, `gender`. Guardian columns are paired — both
or neither. Row-level validation returns `(parsed, error)`; the job runner
treats errors as skip-with-report, not batch abort.

### Idempotency
A row with an `admission_number` that already exists is a row-level error
(`23505`), not a batch failure. Rows without an admission number always
get a new one via `people_alloc_admission_number`.

## Public API (v1.0.0)

### Types
`ImportPreviewRow`, `ImportPreviewResult`, `ImportBatch`.

### Hooks
`usePreviewImport()`, `useCommitImport()`, `useImportBatch(id)`,
`downloadErrorReport(batch)`.

### Components (in-domain)
`StudentImportPage`, `UploadStep`, `MapStep`, `PreviewStep`, `RunStep`,
`buildStudentTemplate`, `downloadTemplate`, `parseCsvHeaders`,
`transformHeaderLine`, `autoDetectMapping`, `CANONICAL_STUDENT_COLUMNS`.

## Cross-domain contracts

- The Python backend now serves `/imports/*`. The frontend reaches it via
  `VITE_BACKEND_URL` with a Supabase user JWT. **If
  `InternalAuthMiddleware` rejects user JWTs, an Edge Function wrapper is
  required.** Flagged in validation step 4.
- The `enqueue_job` RPC (called from `imports.commit`) must match the
  foundation's actual enqueue signature — flag if it differs.

## Deferred items

1. **Staff import** — same framework, thin importer definition. Deferred to
   v2.4.x.
2. **Guardian import as a standalone flow** — currently guardians are created
   *as part of* student import when guardian columns are present. Bulk
   guardian-only import is v2.4.x.
3. **Resumable / partial resume on failure** — if the job crashes mid-batch,
   the batch is marked `failed` and the user must re-upload. Row-level
   idempotency (admission_number) makes re-upload safe. Resumable is v2.4.x.
4. **Progress events via realtime** — current progress is polling-based (2s
   interval). Realtime subscription to `import_batches` is a v2.4.x
   enhancement.
5. **Cancel running import** — no cancel button. v2.4.x.
6. **Session storage of import history page** — a `/people/students/imports`
   listing page surfacing past batches is v2.4.x. Currently batches are
   viewable by polling a specific one.

## Downstream consumers

None — import is admin-only, internal to Domain 2.

## Revision history

- v1.0.0 — 2026-11-22 — Part 2.4 initial freeze.