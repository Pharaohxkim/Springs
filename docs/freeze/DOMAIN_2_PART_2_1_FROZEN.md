# Domain 2 — People — Part 2.1: Students core — FROZEN

**Status:** Frozen at **v1.0.0** (Part 2.1)
**Frozen on:** 2026-11-20
**Freeze authority:** Springs Connect v2 architecture

Domain 2 ships in five parts. This document freezes Part 2.1 only
(Students core). Parts 2.2 (Guardians), 2.3 (Staff), 2.4 (Import), and 2.5
(Promotion + slot contributions) append their own freeze sections when
they land.

## What this means

Part 2.1 owns the student record, admission numbering, stream history, and
the student lifecycle (enrol / transfer / exit). It publishes
`useStudent`, `useStudentsInfinite`, `useAlumniInfinite`, and
`useStudentHistory` for downstream domains. The `people_student_events`
pg_notify channel is live for Domain 8 to subscribe to.

Changes to this contract require a version bump and an A6 entry.

## Verified invariants

### Schema
- `public.people_settings` — singleton, seeded.
- `public.students` — `full_name` is a generated column from
  `first_name`/`other_names`/`last_name`.
- `public.student_stream_history` — partial unique index enforces one
  active row per student.
- `students.current_stream_id` — denormalized convenience column,
  maintained exclusively by RPCs (`people_transfer_student`,
  `people_change_student_status`, `people_create_student`).
- FK `academic_promotion_log.student_id → students.id` — D-01/D-39
  resolved.
- Storage bucket `suzzie-springs-photos` — private, RLS-gated.

### 5 new permissions (approved)
- `people.student.medical.read`
- `people.student.medical.update`
- `people.guardian.create`
- `people.guardian.update`
- `people.staff.deactivate`

Role bundles (super_admin bypasses all, not listed):
- Principal: all 5
- Deputy: medical.read, guardian.create, guardian.update
- Class teacher + staff: medical.read
- Bursar: guardian.create, guardian.update

### RPCs (12)
`people_next_admission_number`, `people_get_student_current_stream`,
`people_list_students`, `people_list_alumni`, `people_get_student`,
`people_get_student_history`, `people_create_student`,
`people_update_student`, `people_transfer_student`,
`people_bulk_transfer_students`, `people_change_student_status`,
`people_set_student_photo`.

### Storage RLS
`photos_read` for student.read or staff.read. `photos_write` / `photos_delete`
for student.update or staff.update.

### Boundary audit
- No deep imports outside `_shared/ui` and the design system.
- No changes to foundation except `routing/routes.ts` (additive) and the
  backend one-line RPC rename in `backend/app/imports/students.py`.

## Public API (v1.0.0)

### Types
`StudentStatus`, `StudentGender`, `StudentListItem`, `StudentDetail`,
`StudentListPage`, `StudentAddress`, `StudentCurrentStream`,
`AlumniListItem`, `AlumniPage`, `HistoryEntry`, `BulkTransferResult`,
`CreateStudentPayload`, `UpdateStudentPatch`.

### Constants
`STUDENT_STATUSES`, `EXIT_STATUSES`, `STATUS_LABELS`, `STATUS_TONES`,
`GENDER_LABELS`, `isExited`, `ageFromDob`.

### Hooks
`useStudent(id)`, `useStudentHistory(id)`, `useStudentsInfinite(filters)`,
`useAlumniInfinite(args)`.

### Components (in-domain only, not exported)
`StudentRow`, `StudentPreview`, `StudentStatusBadge`, `MedicalAlertBadge`,
`PhotoUpload`, `StudentForm`, `BulkActionBar`, `TransferDrawer`,
`ChangeStatusDrawer`, `StreamHistoryTimeline`, `PeopleHomeWidget`,
`PeopleSettingsSection`.

### Notifications / pg_notify
- `people_student_events` — kinds: `student.created`, `student.updated`,
  `student.transferred`, `student.status_changed`. (D-42)

### Readiness checks
`people.students-exist`, `people.settings-present`.

### UI conventions
- **StudentListPage** — split view (420px + flex) at ≥1024px, both panes
  scroll independently, page itself does not scroll. Mobile (<1024px)
  gets card list + FAB.
- **Detail** — `DetailLayout` (main + 280px right rail).
- **Bulk actions** — desktop only in Part 2.1; mobile bulk is deferred
  (see "Deferred items").
- **Bulk status change** — client-side loop over per-student
  `people_change_student_status` RPC, collecting partial results.
  (Deliberate; see Deferred items.)

### Version
`1.0.0`

## Cross-domain table reads (documented exceptions)

- Domain 2 reads `academic_streams`, `academic_grades`, `academic_years`
  (Domain 1) — documented under D-31/D-32. No schema-level import.
- Domain 2 reads `identity_profiles`, `auth.users` (Domain 0).
  Documented under D-31.

## What downstream domains inherit

- **Domain 4 (Assessment):** `useStudent(id)` for mark entry — avoid
  direct table reads; use the hook.
- **Domain 5 (Attendance):** `useStudent(id)`, plus `student_stream_history`
  for historical stream membership. Register RLS reads against
  `students.current_stream_id` for fast stream rosters.
- **Domain 7 (Finance):** `useStudent(id)` for invoice line item
  references.
- **Domain 8 (Communication):** subscribe to `people_student_events` for
  channel membership changes (D-42, activates D-22/D-23).
- **Domain 10 (Analytics):** read `students`, `student_stream_history`
  directly for cross-domain aggregates.

## Deferred items (documented, not blocking)

1. **Server-side PDF ID card download** via `render_pdf` job. Client-side
   print (browser print dialog → PDF) shipped in 2.1. Server-side adds the
   `RenderPdfParams` model for the card layout. Deferred to **2.1.1** once
   `backend/app/render/models.py` is inspected.
2. **Bulk status change RPC** (`people_bulk_change_status_students`). 2.1
   uses a client-side loop, functionally equivalent to
   `people_bulk_transfer_students`'s internal pattern. Promote to a bulk
   RPC if partial-failure UX becomes painful in practice. **v2.1.x**.
3. **Mobile bulk selection** (long-press or "Edit mode"). Desktop-only in
   2.1. **v2.1.x**.
4. **Bulk transfer preview via dedicated review page** (currently: FormDrawer
   shows preview inline before confirm). Acceptable; no separate route.
5. **QR code on ID card.** No barcode/QR library currently in deps.
   **v2.2**.
6. **Student self-service portal** — `students.profile_id` linkage ships
   here; the actual UI (a student logging in sees their record) is **v2.1.x**
   (D-45).
7. **Guardian linkage** — Part 2.2. Students list shows no guardian column
   in 2.1; it appears when 2.2 lands.
8. **Stream roster slot contribution** — Part 2.5. Student detail renders
   `<DetailSlots entity="student">` today (empty); Domain 1's stream detail
   renders `<DetailSlots entity="stream">` (empty) until 2.5 registers
   `StudentRosterSection`.
9. **Photo upload before save** — PhotoUpload component accepts the
   photo after create; on new-student page it is disabled until save.
   Acceptable for 2.1; refactor to "staged photo, upload on save" is
   **v2.1.x**.
10. **Admission format per-year override.** Singleton `people_settings`
    holds one format. If they need different formats per academic year,
    extend the table.

## Downstream consumers of this domain

- Domains 4, 5, 7: `useStudent(id)`, `students` table reads for joins.
- Domain 8: `people_student_events` channel.
- Domain 10: `students`, `student_stream_history` reads.

## Open entries for downstream domains

- **D-42** — `people_student_events` channel — resolved at 2.1 freeze.
- **D-43** — `people_guardian_events` channel — resolves at 2.2 freeze.
- **D-44** — `people_list_stream_roster` helper — resolves at 2.5 freeze.
- **D-45** — Student self-access UI — resolves at 2.1.x.
- **D-46** — Server-side PDF ID card via `render_pdf` — resolves at 2.1.1.
- **T-04** (parent with linked student) — deferred to 2.2 fixture.
- **T-05** (student with self-access) — resolved at 2.1 freeze
  (`student1@springs.test` fixture).

## Revision history

- v1.0.0 — 2026-11-20 — Part 2.1 initial freeze.