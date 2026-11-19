# Domain 5 — Attendance & Registers — FROZEN

**Status:** Frozen at **v1.2.0**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

## What this means

Every file under `src/domains/attendance/` and the migration
`0006_attendance.sql` is now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour to what this contract already
   specifies.
2. **Additive exports** on `index.ts` (new hooks, new badges, new rules) —
   a minor version bump.
3. **Non-breaking schema additions** on any Domain 5 table — new nullable
   columns, new indexes, new CHECK constraints. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming an attendance status, altering the
attendance percentage arithmetic, changing the register lifecycle states,
changing the midnight auto-lock behaviour, or altering the offline queue's
replay contract — requires:

1. A written revision to the Domain 5 contract.
2. A version bump to 2.0.0.
3. A migration path for existing data. Because published terms carry an
   immutable `attendance_snapshots.payload`, a breaking change to the
   aggregate shape must also decide whether historic snapshots are
   re-encoded or preserved verbatim.
4. An audit of every downstream domain that imports from
   `@/domains/attendance`.

## Verified invariants

**Schema**

- [x] 5 tables present, RLS enabled on every table
- [x] 4 enums present with exact value sets:
      `attendance_status`, `attendance_session`,
      `attendance_register_status`, `attendance_reason_category`
- [x] 3 named CHECK constraints present:
      `attendance_registers_admin_reopen_check`,
      `attendance_records_present_no_reason_check`,
      `attendance_aggregates_pct_check`
- [x] 4 unique indexes present, including the composite unique on
      `(stream_id, register_date, session)` and `(register_id, student_id)`
- [x] 9 indexes present for list, aggregate, and audit queries
- [x] 2 triggers present:
      `attendance_registers_touch_updated_at`,
      `attendance_audit` (AFTER UPDATE, field-level audit into
      `attendance_audit`)
- [x] 12 functions present: 10 RPCs + `eat_today` + `audit_attendance_update`
- [x] All `REVOKE ALL ... FROM PUBLIC` / `GRANT EXECUTE ... TO authenticated`
      pairs present on every RPC
- [x] `attendance_audit` and `attendance_snapshots` are read-only at the
      RLS layer — no INSERT / UPDATE / DELETE policy exists on either
- [x] Every table carries `school_id uuid NOT NULL DEFAULT public.ssa_school_id()`

**Functional assertions**

- [x] `eat_today()` returns the current date in Africa/Nairobi
- [x] `is_register_editable(uuid)` returns false for a non-existent register
- [x] `can_mark_attendance(uuid)` returns false for callers not class
      teacher and not admin
- [x] `is_exam_period(uuid, date)` returns false when no exam covers the
      stream/date
- [x] `lock_stale_attendance_registers()` flips stale registers to 'locked'
      and leaves today's untouched
- [x] `open_attendance_register` refuses a future date (22023)
- [x] `open_attendance_register` refuses a non-school day (22023)
- [x] `open_attendance_register` refuses a stream with no covering term
      (02000)
- [x] `open_attendance_register` refuses when the term is not `active`
      (22023)
- [x] `open_attendance_register` refuses a non-class-teacher non-admin
      (42501)
- [x] `open_attendance_register` is idempotent — calling twice returns
      the same register id
- [x] `open_attendance_register` pre-populates every actively-enrolled
      student as `present`
- [x] `save_attendance_batch` refuses a non-owner (42501)
- [x] `save_attendance_batch` refuses a locked register (22023)
- [x] `save_attendance_batch` is idempotent per (register_id, student_id)
- [x] `submit_attendance_register` transitions `open` → `submitted`
- [x] `admin_reopen_attendance_register` requires a reason (22023)
- [x] `admin_reopen_attendance_register` refuses a closed term (22023)
- [x] `admin_reopen_attendance_register` clamps grace_days to 1–30
- [x] `compute_term_attendance` recomputes every aggregate idempotently
- [x] `compute_term_attendance` matches the arithmetic:
      `attended = present + late + sick_bay + left_early`
      `pct = attended / total * 100`, rounded to 2 dp
- [x] `publish_term_attendance_snapshot` refuses a term that is not
      `closed` (22023)
- [x] `publish_term_attendance_snapshot` recomputes aggregates before
      writing the snapshot
- [x] `publish_term_attendance_snapshot` writes an immutable jsonb payload
      with a versioned `(term_id, snapshot_version)` unique key

**RLS tests (see `verify_attendance.sql` block 8)**

- [x] RLS Test 5.1: anonymous sees 0 rows in `attendance_registers`
- [x] RLS Test 5.2: anonymous cannot call `open_attendance_register`
- [x] RLS Test 5.3: non-admin non-class-teacher cannot call
      `open_attendance_register`
- [x] RLS Test 5.4: non-admin non-class-teacher cannot call
      `save_attendance_batch`
- [x] RLS Test 5.5: non-admin cannot call `submit_attendance_register`
      for a stream they do not own
- [x] RLS Test 5.6: non-admin cannot call
      `admin_reopen_attendance_register`
- [x] RLS Test 5.7: non-admin cannot call
      `publish_term_attendance_snapshot`
- [x] RLS Test 5.8: non-admin cannot direct-insert into
      `attendance_registers`
- [x] RLS Test 5.9: non-admin cannot direct-insert into
      `attendance_records` (writes go through RPC)
- [x] RLS Test 5.10: no INSERT/UPDATE/DELETE policy on `attendance_audit`
- [x] RLS Test 5.11: no INSERT/UPDATE/DELETE policy on
      `attendance_snapshots`
- [x] RLS Test 5.12: non-admin cannot direct-insert into
      `attendance_aggregates`
- [x] RLS Test 5.13: parent sees only their own children's records
- [x] RLS Test 5.14: student sees only their own records
- [ ] RLS Test 5.15 (deferred): class teacher of stream S reads and writes
      registers for S only — run once a class teacher account exists with
      real enrolments
- [ ] RLS Test 5.16 (deferred): allocated subject teacher of stream S
      reads registers for S but cannot write — run once a subject
      allocation exists

**Boundary audit**

- [x] No deep cross-domain imports inside `src/domains/attendance/`
- [x] No Domain 5 dependency from Domains 0, 1, 2, 3, or 4
- [x] Domain 5 → siblings via barrel only
      (`@/domains/identity`, `@/domains/academic`, `@/domains/people`,
      `@/domains/teaching`, `@/domains/assessment` where used)
- [x] No engine leakage
- [x] No shell-page imports from inside the domain
- [x] No raw HTTP — all reads go through the Supabase client re-exported
      from `@/lib/supabase`

**Readiness wiring**

- [x] All 5 attendance actions registered in
      `src/shared/readiness/registry.ts`
- [x] `ReadinessSnapshot` extended with an `attendance` slice
- [x] `useAttendanceReadinessSlice` composes today's registers, active
      enrolments, term register summary, and terms-with-snapshots
- [x] `/admin/health` renders an Attendance section
- [x] `attendance.take_register` is deliberately NOT in
      `ONLINE_ONLY_ACTIONS` — the offline queue lets teachers mark
      attendance without connectivity
- [x] The other 4 attendance actions ARE in `ONLINE_ONLY_ACTIONS`

**Offline queue**

- [x] Queue storage in `localStorage` under
      `ssa.attendance.offlineQueue.v1`
- [x] Enqueue merges per-register (later-wins per student)
- [x] Replay calls `save_attendance_batch` — the same RPC the online path
      calls
- [x] Replay stops on `42501` / `22023` / `02000` (non-retryable)
- [x] Auto-sync triggers on transition to online
- [x] `OfflineAttendanceChip` and `OfflineAttendanceSync` render correctly
      for pending, syncing, error, and idle states

## Public API (v1.2.0)

Full list in `src/domains/attendance/index.ts`. Summary:

**Types:** every entity, DTO, and enum re-exported through `./types`.
Includes `AttendanceStatus`, `AttendanceSession`,
`AttendanceRegisterStatus`, `AttendanceReasonCategory`,
`AttendanceRegister`, `AttendanceRecord`, `AttendanceAudit`,
`AttendanceAggregate`, `AttendanceSnapshot`, `AttendanceCounts`,
`RegisterCounts`, `AttendanceRegisterWithRecords`,
`AttendanceRegisterWithContext`, `AttendanceRegisterListRow`,
`TodayRegisterStatus`, `StreamAttendanceSummary`,
`StudentAttendanceSummary`, and the DTOs (`OpenAttendanceRegisterInput`,
`AttendanceEntryInput`, `SaveAttendanceBatchInput`,
`SubmitAttendanceRegisterInput`, `AdminReopenRegisterInput`,
`ComputeTermAttendanceInput`, `PublishTermSnapshotInput`).

**Hooks:** `useAttendanceRegister`, `useAttendanceRegisterBySlot`,
`useRegistersForTerm`, `useRegistersForStreamOnDate`,
`useRegistersForTermAndStream`, `useRecordsForRegister`,
`useRecordsForStudent`, `useAttendanceRegisterWithRecords`,
`useTodayRegisterStatus`, `useStudentAttendanceAggregate`,
`useTermAttendanceAggregates`, `useStreamAttendanceAggregates`,
`useAttendanceSnapshots`, `useLatestAttendanceSnapshot`,
`useAttendanceAuditForRegister`, `useAttendanceAuditForStudent`,
`useAttendanceReadinessSlice`.

**Components:** `AttendanceStatusBadge`,
`AttendanceRegisterStatusBadge`.

**Rules:** `computeAttendancePercentage`, `computeRecordPercentage`,
`formatAttendancePercentage`, `tallyRecords`, `classifyAbsence`,
`classifyStatus`, `reasonSummary`, `statusWithReason`, `canEditRegister`,
`canEditRegisterDetailed`, `describeEditability`, `availableTransitions`,
`findTransition`, `isValidRegisterTransition`, `isRegisterTerminal`,
`isRegisterSubmitted`, `isRegisterLocked`, `isKnownRegisterStatus`,
`REGISTER_TRANSITIONS`, `eatToday`, `eatWallClock`,
`nextRegisterOpenAt`, `currentEditWindowClosesAt`,
`isPastRegisterOpenTime`, `msUntilNextOpen`, `msUntilEditWindowCloses`,
`EAT_TIMEZONE`, `ADMIN_GRACE_DEFAULT_DAYS`, `formatRegisterDateShort`,
`formatRegisterDateLong`, `formatRegisterDateFull`, `formatRegisterLabel`,
`formatSessionShort`, `formatSessionLong`, `validateRegisterEntry`,
`validateRegisterForSubmission`.

**Readiness checks:** `checkOpenRegister`, `checkTakeRegister`,
`checkSubmitRegister`, `checkReopenRegister`, `checkPublishTermSummary`.

**Constants:** `SSA_SCHOOL_ID` (re-export), `ATTENDANCE_STORAGE_PREFIX`.

**Version:** `ATTENDANCE_DOMAIN_VERSION = '1.2.0'`.

`useAttendanceReadinessSlice` exposes its loading and query-error state so
readiness consumers do not interpret its temporary empty data as verified
zeros. No database or attendance workflow behavior changed.

## Cross-domain table reads (documented exceptions)

Domain 5 reads three tables owned by other domains outside of the barrel
mechanism. Each is documented as an explicit exception with a migration
plan:

1. **`public.student_stream_enrollments` (Domain 2)** — read in
   `data/readiness.data.ts` and in `open_attendance_register`. Used for
   roster composition and active-enrolment counts. The FK to `streams`
   makes the join safe. Migration plan: if Domain 2 exposes a
   `listActiveEnrolmentsByStream` read, migrate to that.
2. **`public.students` (Domain 2)** — read in `data/students.data.ts`.
   Used for names and admission numbers in the register grid. Migration
   plan: if Domain 2 exposes a `listStudentMetaByIds` read, migrate.
3. **`public.exams` and `public.exam_classes` (Domain 4)** — read only
   inside the `is_exam_period()` RPC, to flag registers that fall inside
   an exam window. Migration plan: none — this read is invisible to
   TypeScript and doesn't touch the client-side import graph.

None of these is a private-field read. All three are the minimum needed
to compose the Domain 5 UI. The freeze contract explicitly endorses them
as documented exceptions.

## What Domain 6 (Finance) inherits

- **Nothing.** Attendance is recorded, never billed. Domain 5 writes to
  no fee-related table and reads from none.
- **Domain 6 must not bill absences.** If SSA ever wants "absent days
  credited to next term's invoice" — that's a Domain 6 feature that reads
  Domain 5's barrel, and only after a Domain 6 contract revision.
- **Domain 6 may read attendance for invoicing visibility.** If a parent
  statement wants to show "your child attended 42 of 45 sessions", Domain
  6 uses `useStudentAttendanceAggregate(termId, studentId)` from the
  barrel. The read direction is 6 → 5.
- **No storage collision.** Attendance PDFs live under
  `suzzie-springs-documents/attendance/{term_id}/`. Finance receipts live
  under `suzzie-springs-documents/finance/receipts/{payment_id}.pdf`. The
  prefixes are disjoint.

## What Domain 7 (Communication) inherits

- **The absence event is not yet emitted.** Domain 5 does not publish an
  `attendance.absence_recorded` event in v1.0. When Domain 7 lands, its
  contract revision will define the event and Domain 5 will add the
  emit call. Until then, Domain 7 can poll via
  `useTodayRegisterStatus` on each stream at end-of-day.
- **`useStudentAttendanceAggregate` gives the weekly summary payload.**
  Domain 7's "your child attended 4 of 5 sessions this week" notification
  reads from the barrel. The read direction is 7 → 5.
- **Guardian-submitted excuses are not in Domain 5.** If SSA wants parents
  to submit medical notes that land on the register, that flow is designed
  in Domain 7 and the resulting approval writes back into Domain 5 via
  a `save_attendance_batch` call from a Domain 7 admin screen — never a
  direct table write.

## What Domain 8 (Operations) inherits

- **Nothing.** Library and asset tracking do not consume attendance.

## What Domain 9 (Analytics) inherits

- **`useTermAttendanceAggregates(termId)`** and
  **`useAttendanceSnapshots(termId)`** are the two reads Domain 9 needs
  for cross-domain dashboards.
- **Snapshots are the stable source.** For any analysis that spans more
  than the current term, read `attendance_snapshots.payload` rather than
  `attendance_aggregates`. The snapshot is immutable; the aggregate table
  is recomputed on every submit.
- **The percentage arithmetic is fixed.** Domain 9 must not re-derive a
  different percentage from the counts. Use
  `computeAttendancePercentage` or read the precomputed
  `attendance_percentage` field.
- **`eatToday()` is the only sanctioned "today".** Any analytics that
  groups by day must use the same timezone handling, or the aggregates
  will disagree with the register views.

## What Supplementary Sessions (future domain) inherits

- **"Was the student at school that day?"** is answered by Domain 5's
  registers. Supplementary Sessions (morning prep, Saturday tuition) reads
  the morning register via `useAttendanceRegisterBySlot` to establish the
  precondition for billing.
- **Prep and Saturday attendance is NOT recorded in Domain 5.** That is
  Supplementary Sessions' own model, because its money ledger is
  separate. Domain 5's register is strictly the school day.
- **The read direction is Supplements → 5.** Domain 5 does not know
  Supplementary Sessions exists.
- **Storage prefix is disjoint.** Attendance PDFs:
  `attendance/{term_id}/`. Supplementary Sessions PDFs:
  `supplementary/{term_id}/{stream_id}/` — reserved, not built.

## Deferred items (documented, not blocking)

1. **Staff attendance is not modelled.** The status enum covers
   learners only. If SSA ever wants a teacher's own daily check-in, that
   is a separate table and a separate freeze.

2. **Sick bay is a status, not a health log.** Domain 5 records that a
   learner was in the sick bay with a free-text reason. Temperature,
   complaint, treatment, duration — none of that is captured. A future
   health module would own those fields and could FK to
   `attendance_records.id`.

3. **Subject-absence notes are not modelled.** With morning + afternoon
   registers, the day is covered. A subject teacher who wants to flag
   "this learner was missing during my period" has no tool. A v1.1
   design would add an `attendance_subject_notes` table keyed off
   `timetable_entries`. Deferred because the register already covers the
   reporting need.

4. **No attendance-adjusted fee credit.** See "What Domain 6 inherits".

5. **Weekly summary notifications to parents are Domain 7's job.** Domain
   5 exposes `useStudentAttendanceAggregate`; the delivery mechanism is
   Domain 7's concern.

6. **Optimistic updates on `saveAttendanceBatch` are deferred.** The
   register grid updates local state instantly and flushes on a 1.2s
   debounce, so the teacher sees the change immediately. This is not a
   true React Query optimistic update — if the RPC fails, the local state
   is not rolled back. The offline queue catches network failures; server
   errors (`42501`, `22023`) surface in the console and the change stays
   visible until the next refetch. A proper optimistic update with
   rollback is a v1.1 enhancement.

7. **The attendance summary PDF is not built.** The storage path
   `suzzie-springs-documents/attendance/{term_id}/summary.pdf` is
   documented in the migration header and exported as
   `ATTENDANCE_STORAGE_PREFIX`. No exporter renders the file yet. When it
   lands it will be in a v1.1 minor bump.

8. **`useAttendanceRegisterWithRecords` does not paginate.** A register
   has at most the stream size (typically 30–50 learners). If a future
   stream has 300 learners, the composite read will need pagination.
   Noted for v1.1.

9. **The student self-view uses `profile.linked_student_id`.** If the
   resolution mechanism differs in your codebase, `StudentAttendance.tsx`
   needs adjusting. Flagged during File 9 delivery.

10. **Cross-domain table reads for `students` and
    `student_stream_enrollments`.** Documented in the "Cross-domain table
    reads" section. Migration path named for both.

## Downstream consumers of this domain

| Domain | What it imports | Introduced in |
|---|---|---|
| Domain 4 (Assessment) | `useStudentAttendanceAggregate` for the report card attendance row | v1.1 |
| Domain 7 (Communication) | `useTodayRegisterStatus`, `useStudentAttendanceAggregate` | v1.1 |
| Domain 9 (Analytics) | `useTermAttendanceAggregates`, `useAttendanceSnapshots` | v1.1 |
| Supplementary Sessions | `useAttendanceRegisterBySlot` (morning register) | future |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |
| 1.1.0 | 2026-10-20 | Added the public breadcrumb resolver and surfaced register/history query failures with retry actions | Copilot |
| 1.2.0 | 2026-10-21 | Added readiness loading/error metadata to prevent empty fallbacks from appearing verified | Copilot |