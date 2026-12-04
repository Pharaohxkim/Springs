# Domain 2 — People — Part 2.5: Promotion planning + slot contributions — FROZEN

**Status:** Frozen at **v1.0.0** (Part 2.5)
**Frozen on:** 2026-11-22
**Freeze authority:** Springs Connect v2 architecture

## What this means

Part 2.5 closes Domain 2. It fills Domain 1's promotion stubs, delivers the
promotion workflow, and contributes `StudentRosterSection` into Domain 1's
`entity="stream"` slot — proving Phase M end-to-end.

After this freeze, Domain 2 is complete. Next: Domain 3 (Teaching).

## Verified invariants

### Promotion RPCs
- `academic_plan_promotion(from, to, rows)` — replaces stub; validates years,
  target stream membership, uniqueness; clears existing planned rows;
  writes `academic_promotion_log` rows with `status='planned'`.
- `academic_execute_promotion(from, to)` — replaces stub; per-row execution
  with exception boundary; graduates (to_stream_id NULL) and promotes/
  repeats (to_stream_id NOT NULL); drift check on `from_stream_id`; single
  `pg_notify` per batch.
- `academic_get_promotion_candidates(from_year)` — active students with
  active stream in the source year.
- `academic_get_promotion_plan(from, to)` — read plan with derived action
  (`promote`/`repeat`/`graduate`).
- `academic_clear_promotion_plan(from, to)` — clears `planned` rows only.

### Execution semantics
- Target year must have started (`start_date <= current_date`) and not be
  locked.
- For promote/repeat: close current history at `to_year.start_date - 1`,
  open new at `to_year.start_date`, update `students.current_stream_id`.
- For graduate: close history at `current_date - 1`, set status
  `graduated`, `exited_on = current_date`, clear `current_stream_id`.
- Per-row failure is non-fatal; batch continues; failed rows stay
  `planned` for retry.
- Bulk `pg_notify` `{kind: 'promotions.executed', count: N}` on success.

### Slot contribution
- `StudentRosterSection` registered on `entity="stream"` via
  `registerDetailSection`. Order 100 (primary). Permission
  `people.student.read`.
- Backend RPC `people_list_stream_roster(stream_id)` returns active students
  whose current stream is that stream.
- **Phase M proof:** Domain 1's `StreamDetailPage` renders
  `<DetailSlots entity="stream">` (unchanged since Domain 1 freeze). Domain
  2 adds the contribution without Domain 1 changing a single line.

### UI
- `/people/promotions` — 4-step wizard (Years → Assign → Review → Execute).
- Auto-suggest algorithm runs client-side: match source stream suffix to
  target grade's streams; graduate when no next grade exists.
- Review requires typing `PROMOTE` to confirm.
- Failed rows remain in plan; "Retry failed rows" button re-executes.
- `/people` — Promotions card added to the grid (now 5 cards).

## Public API (v1.1.3)

### Types
`PromotionAction`, `PromotionStatus`, `PromotionCandidate`,
`PromotionPlanRow`, `PromotionPlanInput`, `PromotionExecuteResult`,
`StreamRosterEntry`.

### Hooks
`usePromotionCandidates(fromYearId)`, `usePromotionPlan(from, to)`,
`useExecutePromotion()`, `useStreamRoster(streamId)`.
The Domain 2 v1.1.2 account-link addition also exposes
`useStudentAccountCandidates`, `useSetStudentAccount`,
`useGuardianAccountCandidates`, and `useSetGuardianAccount`.
The v1.1.3 cross-domain timetable addition exposes
`useMyStudentScheduleContext` and `useMyGuardianScheduleContexts`; these
return only the signed-in student's or guardian's current student/stream
context through People-owned RPCs.

### Components (in-domain)
`PromotionPage`, `SetupStep`, `PlanStep`, `ReviewStep`, `ExecuteStep`,
`StudentRosterSection`, `suggestPlan`, `extractStreamSuffix`.

## Cross-domain contracts

- **Consumes** Domain 1's `academic_years`, `academic_streams`,
  `academic_grades`, `academic_promotion_log` (RPCs + reads).
- **Contributes** `StudentRosterSection` into Domain 1's `stream` slot.
- **Consumes** accepted Domain 0 student/guardian accounts for self-service
  role views. Migration `0030` binds these accounts to People records.
- `people.student.account_link` and `people.guardian.account_link` gate the
  administrative link controls; matching requires the account email and
  active Student or Guardian role to match the record.
- **Emits** `pg_notify` on `people_student_events`
  (`promotions.executed`).
- No new permissions; uses `academic.promotion.plan` and
  `academic.promotion.execute` (already in seed for principal/super_admin).

## Deferred items

1. **Reversal** — `academic_promotion_log.status = 'reversed'` is not
   settable. No UI. If a promotion must be undone, correction is manual
   (transfer individual students back via `people_transfer_student`).
   Deferred to v2.5.x.
2. **Async execution** — synchronous RPC. For schools with 1000+ active
   students, execution could take 30-60s. Job handler + progress events
   are v2.5.x.
3. **Cross-year drift protection beyond from_stream_id** — if a student's
   grade changed independently, execution may still succeed; admins see
   the outcome. Broader drift detection (compare full state) is v2.5.x.
4. **Promotion history page** — no dedicated "past promotions" view. Each
   pair's plan is readable via the same route. Batch history is v2.5.x.
5. **Automatic stream creation in target year** — if the target year has
   missing streams, the plan step shows "No matching stream". Admin must
   create streams in Domain 1 first. Auto-creation is a Domain 1 concern.

## Downstream consumers

- Domain 3 (Teaching): will read `student_stream_history` for historical
  allocations. No new dependency introduced here.
- Domain 5 (Attendance): same.
- Domain 7 (Finance): reads student's current stream for fee structure
  matching.

## Open entries

- **D-01 / D-39** — promotion_log.student_id FK — resolved at 2.1 freeze.
- **D-44** — `people_list_stream_roster` helper — **resolved at Part 2.5
  freeze**.
- **T-10** — baseline fixture — extended with 2026 year + streams and a
  Grade 9 student for graduate path.

## Domain 2 final state

All five parts frozen:
- 2.1 Students core
- 2.2 Guardians + links
- 2.3 Staff records
- 2.4 Student import wizard
- 2.5 Promotions + slot

Domain 2 total deliverable:
- 4 migrations (0015, 0016, 0017, 0018, 0019)
- 3 RPCs filled (academic_plan_promotion, academic_execute_promotion, plus
  candidates/plan/clear/roster added)
- 1 slot contribution registered (`entity="stream"` → `StudentRosterSection`)
- 1 FastAPI router (`/imports/*`) + 1 job handler (`commit_import`)
- 6 Python job handlers now (was 5)
- 4 frontend list pages (students, guardians, staff, alumni) + 3 detail
  pages + 3 form pages + 1 wizard page + 1 promotions page

## Revision history

- v1.0.0 — 2026-11-22 — Part 2.5 initial freeze. Domain 2 complete.

## Revision history

- v1.0.0 — 2026-11-22 — Part 2.5 initial freeze. Domain 2 complete.
- v1.1.0 — 2026-11-29 — Role-aware retrofit. Migration `0021` adds scope
  filtering to `people_list_students`, `people_list_alumni`,
  `people_list_guardians`, and `people_search_guardians` via
  `identity_get_my_scope()` (Phase N). Backwards-compatible: admins and
  permission holders without scope constraints see everything. Class
  teachers see their streams. Guardians and students see their linked
  rows. UI additions:
  - `<RoleNote>` on StudentListPage, GuardianListPage, AlumniPage
  - `PeopleAdminOverview` registered as admin primary section
  - No changes to types, hooks, or existing components
- v1.1.1 — 2026-12-02 — Added the Phase M `<DetailSlots entity="staff">`
  render to `StaffDetailPage` for Domain 3 teaching schedule contributions.
  UI-only; no schema or public API changes.
- v1.1.2 — 2026-12-03 — Added explicit Identity account linking for student
  and guardian records. Migration `0030` adds guarded account-link permissions
  and candidate/set RPCs; detail pages only offer an exact-email match with
  the corresponding active role. This connects Domain 0 invitations and roles
  to Domain 2 records and Domain 3 self-service timetable access.
- v1.1.3 — 2026-12-03 — Added self-scoped People schedule-context RPCs for
  student and guardian home views. Teaching now consumes the public People
  hooks instead of querying Domain 2 and Domain 1 tables directly.
