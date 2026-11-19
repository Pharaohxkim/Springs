# Domain 1 — Academic Structure & Calendar — FROZEN

**Status:** Frozen at **v1.0.1**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

## What this means

Every file under `src/domains/academic/` and `supabase/migrations/0002_academic_structure.sql` is now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour already specified in the contract.
2. **Additive exports** on `index.ts` (new hooks, new badges) — a minor version bump.
3. **Non-breaking schema additions** on any Domain 1 table — new nullable columns, new indexes. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming a state, altering the term lifecycle, changing grade levels, or changing the streams code format — requires:

1. A written revision to the Domain 1 contract.
2. A version bump to 2.0.0.
3. A migration path for existing data.
4. An audit of every downstream domain that imports from `@/domains/academic`.

## Verified invariants

- [x] All 7 tables present, RLS enabled
- [x] All 5 enums present
- [x] Grade seed: 12 rows, slugs `playgroup`..`g9`, sort_order 0..11
- [x] All 9 triggers present
- [x] All 15 RPCs present
- [x] At most one current year, at most one current term
- [x] `is_school_day` returns true on weekdays with no events
- [x] `is_school_day` returns false on Saturday and Sunday
- [x] No dangling terms
- [x] Stream codes match `^(PG|PP1|PP2|G[1-9])([A-Z])?$`
- [x] Every calendar event falls within its parent year
- [x] Admin calendar creation uses `create_calendar_event` with year,
      optional term, event type, date range, and school-day/public flags
- [x] RLS Test 2.1: anonymous cannot read academic_years
- [x] RLS Test 2.2: anonymous cannot call create_academic_year
- [x] RLS Test 2.3: non-admin cannot call create_academic_year
- [x] RLS Test 2.4: non-admin cannot direct-insert a term
- [x] RLS Test 2.6: non-admin cannot call create_calendar_event
- [x] RLS Test 2.7: non-admin cannot call promote_to_next_year
- [x] RLS Test 2.8: no INSERT policy on term_lifecycle_log
- [x] RLS Test 2.9: non-admin cannot insert promotion_log directly
- [ ] RLS Test 2.10 (deferred): real non-admin teacher sees only read-only academic views — run once a teacher account exists
- [x] Boundary audit: no deep cross-domain imports
- [x] Boundary audit: no Domain 0 → Domain 1 dependency
- [x] Boundary audit: Domain 1 → Domain 0 via barrel only
- [x] Boundary audit: no engine leakage
- [x] Boundary audit: no shell-page imports from inside the domain
- [x] Boundary audit: no raw HTTP

## Public API (v1.0.0)

Full list in `src/domains/academic/index.ts`. Summary:

**Types:** every entity, DTO, and enum — `AcademicYear`, `Term`, `GradeLevel`, `Stream`, `CalendarEvent`, `TermLifecycle`, `TermReminder`, `PromotionLogEntry`, plus their statuses.

**Hooks:** `useAcademicYears`, `useCurrentYear`, `useTermsByYear`, `useAllTerms`, `useTerm`, `useCurrentTerm`, `useGradeLevels`, `useStreams`, `useStream`, `useCalendarEvents`, `useEventsInMonth`, `useTermReminders`, `usePromotionLog`, `usePromoteToNextYear`.

**Components:** `YearStatusBadge`, `TermStatusBadge`, `TermCard`, `StreamCodeBadge`, `TermLifecycleStepper`, `TermRemindersBanner`.

**Rules:** `computeCurrentTerm`, `generateStreamCode`, `isSchoolDayFromEvents`, `availableTransitions`, `findTransition`, `isValidTermTransition`, `isTermFrozen`, `isTermReadOnly`, `nextGradeSlug`, `isTerminalGrade`, `groupGradesByTier`.

**Constants:** `SSA_SCHOOL_ID` (re-export).

## What Domain 2 (People) inherits

- Every table carries `school_id` default `ssa_school_id()`.
- `streams.id` is the FK target for student enrolment. A student belongs to exactly one stream per academic year.
- `streams.class_teacher_id` is set by Domain 1. Domain 2 reads it but does not write it.
- Promotion: Domain 2 subscribes to `academic:promotion_requested` (via event bus — implementation TBD) and applies enrolment changes. Domain 1's `promote_to_next_year` RPC only *records* decisions.
- `promotion_log.student_id` is unconstrained for now. When Domain 2 lands, add `ALTER TABLE public.promotion_log ADD CONSTRAINT promotion_log_student_fk FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE RESTRICT;`. This will require a coordinated migration — flag it in Domain 2's contract.
- Grade 9 is terminal. `nextGradeSlug('g9')` returns null. Domain 2 handles the graduation status.
- Every school day query goes through `is_school_day()` or `isSchoolDayFromEvents()`.

## Downstream consumers

| Domain | What it imports | Introduced in |
|---|---|---|
| (none yet) | — | — |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |
| 1.0.1 | 2026-10-21 | Replaced the calendar create alert with a validated event form using the existing RPC | Copilot |