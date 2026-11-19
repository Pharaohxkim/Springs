# Domain 6 — Supplementary & Activities — FROZEN

**Status:** Frozen at **v2.0.0**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

> **Note on roadmap numbering.** This domain was originally scoped as
> "Supplementary Sessions" (unnumbered, meant to be built after every
> other domain). It has been delivered early — before Finance — because
> the two program ledgers are self-contained and the school needs them
> running while Finance is still being designed. It takes the Domain 6
> slot. Finance becomes Domain 7; every later domain shifts one slot.

## What this means

Every file under `src/domains/supplementary/` and the migration
`0007_supplementary.sql` is now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour to what this contract already
   specifies.
2. **Additive exports** on `index.ts` (new hooks, new badges, new rules)
   — a minor version bump.
3. **Non-breaking schema additions** on any Domain 6 table — new nullable
   columns, new indexes, new CHECK constraints. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming an enum value, altering the pool
arithmetic, changing the split rule, or altering the receipt format —
requires:

1. A written revision to the Domain 6 contract.
2. A version bump to 3.0.0.
3. A migration path for existing data. Because splits are immutable and
   pools drain through them, a breaking change to the split shape must
   also decide whether historic splits are re-encoded.
4. An audit of every downstream domain that imports from
   `@/domains/supplementary`.

## Verified invariants

**Schema**

- [x] 21 tables present, RLS enabled on every table
- [x] 11 enums present with exact value sets:
      `supplementary_program_code`, `supplementary_attendance`,
      `supplementary_session_teacher_role`, `supplementary_ledger_entry_kind`,
      `supplementary_pool_kind`, `supplementary_payment_method`,
      `supplementary_payment_status`, `supplementary_split_kind`,
      `supplementary_activity_eligibility_mode`,
      `supplementary_activity_status`, `supplementary_participant_status`
- [x] 16 named CHECK constraints present
- [x] 14 unique indexes present, including the partial indexes on
      `supplementary_waives` and `supplementary_activity_participants`
- [x] 6 touch triggers present on programs, enrollments, sessions,
      session_records, payments, and activities
- [x] 23 functions present: 6 helpers + 17 RPCs
- [x] Every RPC has `REVOKE ALL ... FROM PUBLIC` and
      `GRANT EXECUTE ... TO authenticated`
- [x] `supplementary_audit` is read-only at the RLS layer — no
      INSERT / UPDATE / DELETE policy exists
- [x] `supplementary_splits` is write-only via RPC at the RLS layer —
      only a SELECT policy exists
- [x] `supplementary_ledger` is write-only via RPC at the RLS layer —
      only a SELECT policy exists
- [x] Every table carries `school_id uuid NOT NULL DEFAULT public.ssa_school_id()`

**Seed data**

- [x] Exactly 2 rows in `supplementary_programs`
      (`morning_prep`, `saturday_tuition`)
- [x] Rate rows: 16 if a current academic year exists at migration time,
      0 otherwise. The admin seeds them from the settings UI when needed.
- [x] Eligibility rows: seeded for prep (G1–G9) and Saturday (G3–G9)
      against the current year, or skipped if no current year exists.

**Functional assertions**

- [x] `supplementary_pool_for(student, prep)` returns `'prep'`
- [x] `supplementary_pool_for(student_g3, sat)` returns `'sat_g3'`
- [x] `supplementary_pool_for(student_g4_9, sat)` returns `'sat_g4_9'`
- [x] `supplementary_rate_for` respects the `effective_from` /
      `effective_to` window
- [x] `supplementary_student_balance` returns 0 for no data
- [x] `supplementary_pool_balance` returns 0 for no data
- [x] `supplementary_is_saturday_session_day(Sunday)` returns false
- [x] `supplementary_is_saturday_session_day(Saturday)` returns true
      unless a closure event covers the date
- [x] `open_supplementary_session` refuses future dates (22023)
- [x] `open_supplementary_session` refuses non-school days for prep (22023)
- [x] `open_supplementary_session` refuses non-Saturday for Saturday
      tuition (22023)
- [x] `open_supplementary_session` refuses when the term is not active
      (22023)
- [x] `open_supplementary_session` is idempotent
- [x] `open_supplementary_session` pre-populates every enrolled learner as
      `absent`
- [x] `save_supplementary_attendance_batch` fires a `charge` entry on
      absent → present
- [x] `save_supplementary_attendance_batch` fires a `charge_reversal` on
      present → absent
- [x] `save_supplementary_attendance_batch` suppresses charges when an
      active waive covers the learner
- [x] `cancel_supplementary_session` reverses every charge from the
      session
- [x] `record_supplementary_payment` creates a `pending` claim with no
      receipt and no ledger entry
- [x] `confirm_supplementary_payment` issues a receipt, writes a
      `payment_confirmed` ledger entry, and (indirectly, via the pool
      arithmetic) credits the pool
- [x] `confirm_supplementary_payment` is idempotent-guarded — a payment
      already confirmed cannot be re-confirmed
- [x] `reject_supplementary_payment` sets status to `rejected` with a
      required reason
- [x] `admin_record_supplementary_payment` writes a `confirmed` payment
      with a receipt and ledger entry in one call
- [x] `record_supplementary_split` drains the pool by
      `pool_amount_at_split`
- [x] `record_supplementary_split` refuses a cut that exceeds the pool
      balance
- [x] `record_supplementary_split` refuses a share sum that does not
      equal `pool_amount_at_split − cut_amount`
- [x] `apply_supplementary_waive` requires a reason
- [x] `remove_supplementary_waive` requires a reason
- [x] `create_supplementary_activity` requires a name and non-negative
      charge
- [x] `add_supplementary_participant` enforces grade eligibility when
      the activity is `grade_filtered`
- [x] `record_supplementary_activity_payment` issues a receipt and sets
      the participant to `paid`
- [x] `refund_supplementary_activity_payment` requires a reason and
      cannot exceed the original payment
- [x] `waive_supplementary_activity_participant` only waives `unpaid`
      participants
- [x] `rollover_supplementary_balances` is idempotent — a second run
      for the same (from, to) pair writes no additional entries

**Boundary audit**

- [x] No deep cross-domain imports inside `src/domains/supplementary/`
- [x] No Domain 6 dependency from Domains 0–5
- [x] Domain 6 → siblings via barrel only:
      `@/domains/identity`, `@/domains/academic`, `@/domains/attendance`
      (only for `eatToday`)
- [x] No engine leakage
- [x] No shell-page imports from inside the domain
- [x] No raw HTTP — all reads and writes go through the Supabase client
      re-exported from `@/lib/supabase`

**Readiness wiring**

- [x] All 10 supplementary actions registered in
      `src/shared/readiness/registry.ts`
- [x] `ReadinessSnapshot` extended with a `supplementary` slice
- [x] `useSupplementaryReadinessSlice` composes today's sessions, pool
      balances, pending claims, and day-kind flags
- [x] `/admin/health` renders a Supplementary section with all 10
      actions
- [x] The following are in `ONLINE_ONLY_ACTIONS`:
      `confirm_payment`, `record_split`, `settle_term`,
      `refund_activity_payment`
- [x] The following are deliberately NOT online-only (offline-tolerant):
      `open_session`, `record_payment`, `apply_waive`,
      `create_activity`, `add_participant`,
      `record_activity_payment`

## Public API (v2.0.0)

Full list in `src/domains/supplementary/index.ts`. Summary:

**Types:** every entity, DTO, and enum re-exported through `./types`.
Includes `SupplementaryProgram`, `SupplementaryProgramRate`,
`SupplementaryProgramEligibility`, `SupplementaryEnrollment`,
`SupplementarySession`, `SupplementarySessionRecord`,
`SupplementarySessionTeacher`, `SupplementaryLedgerEntry`,
`SupplementaryPayment`, `SupplementaryReceipt`, `SupplementarySplit`,
`SupplementarySplitLine`, `SupplementaryWaive`,
`SupplementaryAuditEntry`, `SupplementaryActivity`,
`SupplementaryActivityParticipant`, `SupplementaryActivityPayment`,
`SupplementaryActivityRefund`, `SupplementaryActivityReceipt`, plus
the DTOs and the composite shapes (`SupplementaryStudentMeta`,
`SupplementaryEnrollmentRow`, `SupplementaryPendingClaimRow`,
`SupplementaryPoolSummary`, `SupplementarySplitRow`,
`SupplementaryActivitySummary`, `SupplementarySessionRow`).

**Hooks:** 40+ hooks across `usePrograms`, `useEnrollments`,
`useSessions`, `useSessionRecords`, `useLedger`, `usePayments`,
`useSplits`, `useWaives`, `useActivities`, `useStudentMeta`, plus the
readiness slice composer.

**Components:** `SessionStatusBadge`, `PaymentStatusBadge`,
`ActivityStatusBadge`, `ParticipantStatusBadge`, `WaiveChip`,
`LedgerEntryRow`.

**Rules:** 40+ pure functions including `planAttendanceTransition`,
`studentBalance`, `poolBalance`, `poolBreakdown`, `tallyLedger`,
`validateSplitProposal`, `formatProgramReceiptNumber`,
`formatActivityReceiptNumber`, `isStudentEligibleForActivity`,
`effectiveParticipantCharge`, and every date helper.

**Readiness checks:** `checkOpenSession`, `checkRecordPayment`,
`checkConfirmPayment`, `checkRecordSplit`, `checkApplyWaive`,
`checkSettleTerm`, `checkCreateActivity`, `checkAddParticipant`,
`checkRecordActivityPayment`, `checkRefundActivityPayment`.

**Constants:** `SSA_SCHOOL_ID` (re-export),
`SUPPLEMENTARY_STORAGE_PREFIX`.

**Version:** `SUPPLEMENTARY_DOMAIN_VERSION = '2.0.0'`.

### v2.0.0 readiness result change

`useSupplementaryReadinessSlice` now exposes `loading` and `error`. Pending
claim counts and pool balances are nullable: `null` means the value is not
available for the current context, rather than zero. Admin-only payment and
pool reads run only for administrators. Consumers must handle the nullable
values and must not infer an empty queue or pool from them. No
database migration is required; the shared readiness snapshot is the only
consumer of these result fields.

## Cross-domain table reads (documented exceptions)

Domain 6 reads three tables owned by other domains outside the barrel:

1. **`public.students`** — read in `data/students.data.ts` for name and
   admission-number resolution. The table has no `full_name` column;
   `composeStudentName` builds the display name from `first_name`,
   `other_names`, and `last_name`. Migration plan: if Domain 2 ever
   exposes a `listStudentMetaByIds`, migrate.
2. **`public.student_stream_enrollments` and `public.streams`** — read
   inside `supplementary_pool_for` and the eligibility check inside
   `add_supplementary_participant`. Used to resolve a learner's grade.
3. **`public.school_calendar_events`** — read inside
   `supplementary_is_saturday_session_day` to detect closures. Migration
   plan: none — this read is invisible to TypeScript.

None of these is a private-field read. All three are the minimum needed
to compose the Domain 6 UI.

## What Domain 7 (Communication) inherits

- **The reminder payload is exposed via reads.** Domain 7 uses
  `usePendingPayments`, `usePaymentsForStudent`, and
  `useLedgerForStudent` to build reminder notifications. Delivery is
  Domain 7's concern; this domain does not send anything.
- **The absence event is not emitted.** Domain 6 does not publish an
  event on session-record change. Domain 7's contract revision will
  define the event and Domain 6 will add the emit call. Until then,
  Domain 7 polls the reads.
- **Activity deadline reminders** — Domain 7 uses `useActivity` and
  `useParticipants` to know who is unpaid and approaching the deadline.
- **The read direction is 7 → 6.** Domain 6 does not import from
  Domain 7.

## What Domain 8 (Operations) inherits

- **Nothing.** Library and asset tracking do not touch supplementary
  money.

## What Domain 9 (Analytics) inherits

- **`useSessionsForTerm`, `useSessionRecords`, and `useLedgerForPool`**
  are the three reads Domain 9 needs for cross-domain dashboards.
- **`tallyLedger` and `poolBreakdown` are the canonical aggregation
  helpers.** Analytics must use these, not a re-implementation.
- **Splits are immutable and drain the pool.** Analytic queries that
  compare pools across terms must subtract `pool_amount_at_split`, not
  just sum the inflows.
- **Receipts carry program-specific prefixes.** A `SSA-PREP-*` number is
  prep; `SSA-SAT-*` is Saturday; `SSA-ACT-*` is an activity. Any
  grouping that mixes them is a mistake.

## What Domain 10 (Settings) inherits

- **Auto-enroll policy** for term/year transitions. This domain reads
  from Settings when it needs to know whether to auto-enroll a learner
  in the next term. For v1.0, auto-enroll is manual; the setting is
  reserved.

## What Finance (now Domain 7, in development) inherits

- **Nothing directly.** The two ledgers are disjoint. Finance never sees
  prep/tuition money; Supplementary never touches vote heads, invoices,
  or term balances.
- **If a combined view is ever wanted** — "the parent paid KES 1,200 to
  the school this term, KES 100 of which was prep" — that is a Domain 9
  analytics join, not a schema change in either domain.
- **Storage prefix is disjoint.** Supplementary receipts live under
  `supplementary/`. Finance receipts live under `finance/`. No
  collision.

## Deferred items (documented, not blocking)

1. **No field-level audit trigger for `supplementary_session_records`.**
   The `supplementary_audit` table exists but no trigger writes to it in
   v1.0. Charge and reversal entries in the ledger are the current audit
   trail. A v1.1 addition would mirror Domain 5's `audit_attendance_update`.

2. **Enrollment writes have no RPC.** The admin enrollments page lists
   learners but the "Enroll" button is disabled. A
   `enroll_supplementary_learner` and `unenroll_supplementary_learner`
   RPC pair is a v1.1 addition.

3. **Auto-enroll policy is not implemented.** The intent is that at
   term or year start, admins can bulk re-enroll learners from the
   previous term. For v1.0 this is manual.

4. **Opening balances are entered manually, one by one.** A CSV import
   is deferred. For a school with ~400 learners, this is a few hours of
   admin work at first deployment.

5. **Receipt PDFs are not rendered.** The `storage_path` column exists
   and the path format is documented in the migration header
   (`supplementary/receipts/{payment_id}.pdf`). No renderer ships yet.

6. **Split PDFs are not rendered.** Same reason. Path reserved at
   `supplementary/splits/{split_id}.pdf`.

7. **Activity export (CSV/PDF) is not built.** The path is reserved
   (`supplementary/activity-exports/{activity_id}.csv`) but no exporter
   ships. The freeze doc names it.

8. **No offline queue for attendance marking.** Domain 5's offline
   pattern was not replicated here. Prep sessions happen at the gate
   with the teacher present; connectivity is expected. If SSA ever
   reports flaky connectivity at 06:30, the Domain 5 pattern copies over
   cleanly.

9. **Split shares do not validate that the teacher is on the session
   roster.** The approver enters shares manually. A future check would
   cross-reference `supplementary_session_teachers` and warn when a
   shared teacher never taught the pool.

10. **No "un-cancel session" RPC.** Cancelled sessions cannot be
    restored in v1.0. The admin must reopen the session manually (a new
    row) or accept the loss of the day's charges.

11. **Admin-only readiness data is role-gated.** Non-administrators receive
    `null` for pending claims and pool balances; failed reads surface through
    the slice's error state instead of returning zero.

12. **Student self-access is unresolved.** `students` has no
    `profile_id` column, so `StudentSupplementaryPage` reads a
    `studentId` from search params. Fixing this is a Domain 2 change,
    not a Domain 6 change.

## Downstream consumers of this domain

| Domain | What it imports | Introduced in |
|---|---|---|
| Domain 7 (Communication) | `usePendingPayments`, `usePaymentsForStudent`, `useLedgerForStudent`, `useActivity`, `useParticipants` | Future |
| Domain 9 (Analytics) | `useSessionsForTerm`, `useSessionRecords`, `useLedgerForPool`, `tallyLedger`, `poolBreakdown` | Future |
| Domain 10 (Settings) | Reserved: auto-enroll policy read | Future |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |
| 1.1.0 | 2026-10-20 | Added the public breadcrumb resolver, retryable session-load errors, and retention/retry for failed attendance saves | Copilot |
| 2.0.0 | 2026-10-21 | Made unavailable readiness values nullable and surfaced slice loading/errors; removed silent admin-only read fallbacks | Copilot |