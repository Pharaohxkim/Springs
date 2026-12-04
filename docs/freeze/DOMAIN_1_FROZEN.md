# Domain 1 — Academic Structure & Calendar — FROZEN

**Status:** Frozen at **v1.0.0**
**Frozen on:** 2026-11-18
**Freeze authority:** Springs Connect v2 architecture

## What this means

Domain 1 owns the school's temporal and structural frame: academic years,
terms, grade ladder, streams, calendar events, and the readiness framework
that gates term lifecycle transitions. Every other domain reads from it.
`useCurrentAcademicContext()` is the single hook every downstream domain
calls to know "which year, which term, is the term closed."

Changes to this contract require a version bump and an A6 entry.

## Verified invariants

### Schema

- `academic_years`, `academic_terms`, `academic_grades`, `academic_streams`,
  `academic_calendar_events`, `academic_calendar_event_types`,
  `academic_school_day_overrides`, `academic_term_readiness_checks`,
  `academic_promotion_log` — all present, all RLS-enabled.
- Partial unique indexes enforce at most one current year and one current
  term system-wide.
- `academic_terms` enforces non-overlap within a year in the RPC layer
  (`academic_create_term`, `academic_update_term`).
- `academic_promotion_log.student_id` exists as a bare UUID with no FK —
  closes at Domain 2 freeze (D-39).
- 12 grades seeded from the CBC ladder: Playgroup, Pre-Primary 1,
  Pre-Primary 2, Grade 1…Grade 9.
- 10 system event types seeded: `public_holiday`, `school_holiday`,
  `exam_period`, `sports_day`, `parents_meeting`, `staff_meeting`,
  `cultural_day`, `closing_day`, `opening_day`, `other`.

### Functional assertions (verified by `verify_academic.sql`)

- Seed counts: 12 grades, ≥10 system event types.
- One open-phase blocking readiness check seeded (`class_teachers_assigned`).
- Promotion stubs raise `0A000` (feature_not_supported) with a clear message
  pointing at D-01.
- `academic_is_school_day` returns `false` for a Saturday and `true` for a
  Monday (default Mon–Fri school-days model).
- `is_exam_period(stream_id, date)` respects school-wide, grade-scoped, and
  stream-scoped `exam_period` events in the stream's year.

### Readiness framework

`academic_term_readiness_checks` is a registry. Every other domain
registers its checks via `academic_register_term_check(...)`, which is
`security definer` and revoked from `authenticated` — only migrations
(service_role) may register. Domain 1 seeds one check; downstream domains
add theirs with no change to Domain 1.

Evaluators are RPCs of the form `(p_term_id uuid) returns jsonb` where
`jsonb.ok`, `jsonb.message`, and optional `jsonb.details` are read. Each
check has a `phase` (`close` or `open`) and a `severity`
(`blocking` or `warning`).

### RLS tests

- `academic_calendar_events` `visibility = 'staff'` hides events from
  guardians and students; `visibility = 'admin'` hides from class teachers.
  (Manually verified — reproducible via role-switch during the walkthrough.)

### Boundary audit

- Domain 1 consumes Identity through its public `domains/identity/index.ts`
  API (`useUsers`) for the active class-teacher picker.
- SQL name resolution reads `identity_profiles` as documented below; other
  reads are to foundation-owned tables or Domain 1 tables.
- Foundation untouched except additive route entries.

## Public API (v1.0.0)

### Types

`AcademicYearListItem`, `AcademicYearDetail`, `AcademicTermSummary`,
`AcademicTermDetail`, `AcademicGrade`, `AcademicStreamListItem`,
`AcademicStreamDetail`, `CalendarEvent`, `CalendarEventDetail`,
`CalendarEventType`, `CalendarEventVisibility`, `SchoolDayOverride`,
`CurrentAcademicContext`, `TermReadinessEvaluation`, `ReadinessCheckResult`,
`ReadinessCheckSeverity`, `ReadinessPhase`, `TermEditingWindow`.

### Constants

`TERM_SEQUENCE_LABELS`, `EVENT_VISIBILITY_LABELS`,
`TERM_EDITING_WINDOW_LABELS`.

### Hooks

`useCurrentAcademicContext()`, `useYears()`, `useYear(id)`, `useTerms(yearId)`,
`useTerm(id)`, `useGrades()`, `useStreams(args)`, `useStream(id)`,
`useCalendarEvents(args)`, `useEventTypes()`, `useSchoolDayOverrides(from, to)`.

### RPC helpers (server-side, direct SQL access allowed downstream)

- `is_exam_period(p_stream_id uuid, p_date date) returns boolean` — D-36
- `academic_is_school_day(p_date date) returns boolean` — D-41
- `academic_count_school_days(p_from date, p_to date) returns int`
- `academic_evaluate_term_checks(p_term_id uuid, p_phase text) returns jsonb`

### Notifications emitted

- `academic.term_closed` — to all staff (super_admin, principal, deputy,
  bursar, class_teacher, subject_teacher, staff) on close.
- `academic.term_reopened` — to admins only on reopen.
- Push fan-out fires automatically via the foundation's `fn_notify_push`
  trigger on `notifications`.

### pg_notify channels

- `academic_term_events` — payload `{kind: 'term.closed' | 'term.reopened',
  term_id, year_id}`. D-37.
- `academic_stream_events` — payload `{kind: 'stream.created' |
  'stream.updated' | 'stream.deactivated' | 'stream.reactivated', stream_id,
  year_id}`. D-38.

### Readiness checks registered with foundation health

`academic.current-year`, `academic.current-term`, `academic.streams-exist`.

### Version

`1.0.0` — initial freeze.

## Cross-domain table reads (documented exceptions)

Domain 1 reads `identity_profiles` (Domain 0) to resolve class-teacher
names. The stream editor also calls Identity's public `useUsers` API to
offer only active users with the `class_teacher` role. Both are covered by
D-31 (identity user lookup/listing), resolved at Domain 0 freeze.

## What Domain X inherits

- **Domain 2 (People):** `useCurrentAcademicContext()`, `useStreams()` to
  populate enrolment pickers; `academic_grades` for student grade
  references. Promotion UI ships at Domain 2 freeze, closing D-01/D-39.
- **Domain 3 (Teaching):** `useStreams()`, `useGrades()`, `useTerms()`;
  `is_exam_period` not used here.
- **Domain 4 (Assessment):** `is_exam_period(stream_id, date)` (D-36);
  `useCurrentAcademicContext()` to gate marks entry during term-close.
- **Domain 5 (Attendance):** `academic_is_school_day(date)` (D-41);
  `useCurrentAcademicContext()` to gate register-open during term-close.
- **Domain 6 (Supplementary):** subscribe to `academic_term_events` channel
  for term lifecycle (D-37).
- **Domain 7 (Finance):** `useCurrentAcademicContext()` to gate invoice
  generation during term-close.
- **Domain 8 (Communication):** subscribe to both channels for channel
  archive / class channel creation (D-37, D-38).
- **Domain 10 (Analytics):** read academic tables for KPIs.
- **Domain 11 (Settings):** read academic tables (already manages school
  profile from Domain 0).

## Deferred items (documented, not blocking)

1. **Promotion planning + execute UI + RPC bodies.** Domain 1 ships the
   `academic_promotion_log` table (with no `student_id` FK) and stubs
   `academic_plan_promotion` / `academic_execute_promotion` to raise
   `0A000`. Resolves at Domain 2 freeze (D-01, D-39).
2. **Bulk stream creation template** ("create all 12 grades A-streams in
   one click"). Individual create + clone covers v1.0.
3. **Recurring calendar events** ("every Friday"). Deferred to v1.1.
4. **In-app toast on save/close/reopen.** Dialog inline status; swaps to
   the foundation toast when its API is confirmed.
5. **`?` shortcut-help overlay.** Shortcut hints printed inline at the
   footer of each page.
6. **Consolidation of `school_profile` with `foundation_school`.**
   Additive; audit when both stable.
7. **`academic_set_current_term` also sets its year current.** Currently,
   setting a term current does NOT automatically set its year current — the
   admin does both. If this is a friction point after Domain 2 walkthrough,
   revisit as a minor bump.
8. **Hard delete for streams and years.** Soft-only in v1.0
   (`is_active`, `locked_at`).

## Downstream consumers of this domain

- Domain 2 — `useCurrentAcademicContext`, `useStreams`, `useGrades`.
- Domain 3 — `useStreams`, `useGrades`, `useTerms`.
- Domain 4 — `is_exam_period`, `useCurrentAcademicContext`.
- Domain 5 — `academic_is_school_day`, `useCurrentAcademicContext`.
- Domain 6 — `academic_term_events` channel subscription.
- Domain 7 — `useCurrentAcademicContext`.
- Domain 8 — both `pg_notify` channels.
- Domain 10 — read academic tables.
- Domain 11 — read academic tables.

## Open entries for downstream domains

- **D-39** — `promotion_log.student_id` FK — resolves at Domain 2 freeze
  via additive migration `0016`.
- **T-10** — baseline fixture resolved here; downstream tests that need a
  real stream + term can reuse it.
- **D-15** — Communication events emitted by 4/5/6/7 (unchanged).

## Revision history

- v1.0.0 — 2026-11-18 — Initial freeze.










## Revision history

- v1.0.0 — 2026-11-18 — Initial freeze.
- v1.1.0 — 2026-11-19 — UI redesign. No API, hook, RPC, or behavior changes.
  All pages rebuilt against the design reference:
  - `AcademicHomePage` — dashboard with setup checklist, stat cards, keyboard shortcuts hint
  - `YearsPage` — DataTable + FormDrawer for create + mobile FAB
  - `YearDetailPage` — `DetailLayout` (main = terms list, sidebar = status + metadata)
  - `TermDetailPage` — `DetailLayout` with readiness panels in main, status in sidebar
  - `GradesPage` — clean row list with Toggle switches
  - `StreamsPage` — DataTable + FormDrawer for create + clone drawer + mobile FAB
  - `StreamDetailPage` — `DetailLayout` (main = overview + slots, sidebar = status/metadata)
  - `CalendarPage` — proper calendar grid on desktop, event list on mobile, FAB for new events
  - `EventTypesPage` — clean row list with Toggle switches
  - Deleted: `components/StreamFormDialog.tsx` (replaced by inline FormDrawer),
    `hooks/useMediaQuery.ts` and `hooks/useKeyboardShortcuts.ts` (moved to `_shared/ui/hooks`).
  - Note: `components/Dialog.tsx` retained for the four modal helpers
    (TermCloseDialog, TermReopenDialog, CalendarEventDialog, SchoolDayOverrideDialog).