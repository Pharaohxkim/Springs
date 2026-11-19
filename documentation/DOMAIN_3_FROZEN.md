# Domain 3 — Teaching — FROZEN

**Status:** Frozen at **v1.0.0**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

## What this means

Every file under `src/domains/teaching/` and the migration
`0004_teaching.sql` is now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour to what the contract already specifies.
2. **Additive exports** on `index.ts` (new hooks, new badges) — a minor
   version bump.
3. **Non-breaking schema additions** on any Domain 3 table — new nullable
   columns, new indexes. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming a slot kind, altering the generator
algorithm, changing the teacher-conflict rule, or changing the subject
catalogue seed — requires:

1. A written revision to the Domain 3 contract.
2. A version bump to 2.0.0.
3. A migration path for existing data.
4. An audit of every downstream domain that imports from `@/domains/teaching`.

## Verified invariants

- [x] All 6 tables present, RLS enabled
- [x] All 3 enums present with exact value sets
- [x] 13 subjects seeded
- [x] 28 subject-band mappings
- [x] 17 weekday period slots, 5 Saturday period slots
- [x] Morning-prep slot at 06:45–07:45
- [x] Lunch slot at 12:40–14:00
- [x] All 6 CHECK constraints present
- [x] Exclusion constraint on `timetable_versions` present
- [x] Both unique indexes on `teacher_allocations` present
- [x] Both unique indexes on `timetable_entries` present
- [x] All 7 triggers present
- [x] All 9 RPCs present
- [x] Zero teacher conflicts in every version
- [x] At most one published version per term
- [x] Every published version has an `effective_from`
- [x] No dangling allocations
- [x] No dangling entries
- [x] No entries sit on non-teaching slots
- [x] RLS Test 2.1: anonymous cannot read subjects
- [x] RLS Test 2.2: authenticated can read subjects
- [x] RLS Test 2.3: non-admin cannot create custom subjects
- [x] RLS Test 2.4: non-admin cannot direct-insert into subjects
- [x] RLS Test 2.5: non-admin cannot call `save_allocation_batch`
- [x] RLS Test 2.6: non-admin cannot direct-insert into `teacher_allocations`
- [x] RLS Test 2.7: non-admin cannot call `create_timetable_draft_version`
- [x] RLS Test 2.8: non-admin cannot call `publish_timetable_version`
- [x] RLS Test 2.9: non-admin cannot call `amend_timetable_version`
- [x] RLS Test 2.10: non-admin cannot direct-insert into `timetable_versions`
- [x] RLS Test 2.11: non-admin cannot direct-insert into `timetable_entries`
- [x] RLS Test 2.12: authenticated can read `timetable_entries`
- [ ] RLS Test 2.13 (deferred): teacher reads only own allocations — run once a teacher exists
- [ ] RLS Test 2.14 (deferred): class teacher reads their stream's allocations — run once a class teacher exists
- [x] Boundary audit: no deep cross-domain imports
- [x] Boundary audit: no Domain 3 dependency from Domains 0, 1, or 2
- [x] Boundary audit: Domain 3 → siblings via barrels only
- [x] Boundary audit: no engine leakage
- [x] Boundary audit: no shell-page imports
- [x] Boundary audit: no raw HTTP
- [x] Boundary audit: health domain obeys barrels

## Public API (v1.0.0)

Full list in `src/domains/teaching/index.ts`. Summary:

**Types:** `Subject`, `SubjectWithMappings`, `SubjectBandMapping`, `PeriodSlot`, `SlotKind`, `DayKind`, `TeacherAllocation`, `AllocationWithContextFull`, `TimetableVersion`, `TimetableVersionStatus`, `TimetableEntry`, `TimetableEntryWithContext`, `TimetableWeekGrid`, `TeacherWorkloadSummary`, and every DTO.

**Hooks:** `useSubjects`, `useSubjectsWithMappings`, `useBandMappings`, `usePeriodSlots`, `useTeachingSlots`, `usePeriodSlotsByDayKind`, `useAllocations`, `usePublishedVersion`, `useTimetableVersions`, `useTimetableEntries`, `useStreamEntries`, `useStreamEntriesOnDate`, `useMyTimetable`, `useMyClassTimetable`, `useTeacherWorkload`.

**Components:** `SubjectBadge`, `TimetableVersionBadge`, `TimetableEntryCell`, `TeacherWorkloadCard`.

**Rules:** `detectTeacherConflicts`, `hasNoTeacherConflicts`, `findConflictingEntry`, `checkAllocationCoverage`, `cbcTierForGradeSortOrder`, `checkPeriodCoverage`, `summarizeCoverage`, `checkVersionOverlap`, `isEffectiveFromAvailable`, `describeVersionOverlap`, `generateTimetableForLowerPrimary`, `generateTimetableForUpperPrimary`, plus the entire `formatSlotLabel` and `TimeGrid` helper sets.

**Constants:** `SSA_SCHOOL_ID` (re-export).

People's staff detail page consumes `useTeacherWorkload` and
`TeacherWorkloadCard` to show current-term assignments for teacher profiles.
Stream-specific timetable links are shown alongside the workload, while
People displays staff-record and account status. The Teaching domain remains
the source of truth for allocation, timetable, and workload data.

## What Domain 4 (Assessment) inherits

- **Allocations drive who can enter marks.** A teacher can only enter marks
  for a subject in a stream if there is a matching `teacher_allocation`
  row. The RPC that opens a marks entry screen must verify this.
- **The published timetable is the source of "which lesson is this?"**
  When an exam runs, its slot should resolve to a `timetable_entry` via
  `resolve_timetable_version_for_date`. This links exam scheduling to the
  real timetable.
- **Subject catalogue is authoritative.** Exam subjects must reference
  `subjects.id`, never a free-text name.
- **`cbcTierForGradeSortOrder` is exported** because Assessment needs to
  know which band a stream belongs to (to pick the right grading scheme).
- **Timetable versions can be amended mid-term.** Exams scheduled against
  a version must store the `version_id` at scheduling time so historic
  exams don't retroactively change when a new version is published.

## What Domain 5 (Attendance) inherits

- **`useStreamEntriesOnDate(termId, streamId, isoDate)`** is the single
  call that resolves "what is scheduled for this stream on this date?" —
  it internally picks the correct timetable version. Attendance uses this
  to know which teacher owns the period.
- **`useTeachingSlots`** gives the daily teaching structure. Attendance's
  register layout matches this.
- **Non-teaching slots carry no entries.** A register is only opened for
  `is_teaching_slot = true` slots. Prep, assembly, breaks, lunch, and CBE
  activities are outside the register.
- **Morning prep and Saturday tuition are NOT in this domain.** They
  belong to a future Supplementary Sessions domain, because their
  finances are separate from the fee statement. Domain 5's register is
  strictly the school day.
- **CBE activities (15:20–16:15) are `is_teaching_slot = false`.** If
  attendance is required for them, that's a Domain 5 contract revision,
  not a silent change here.

## Deferred items (documented, not blocking)

1. **`MyTimetable` renders one grid per stream rather than a merged
   teacher-week grid.** The per-stream `TimetableGrid` component is
   designed for one stream, not for a teacher's week across streams. A
   proper `MyWeekGrid` widget is planned for Domain 3 v1.1.

2. **`MyTimetable` and `MyClassTimetable` pass `gradeSortOrder={9}` as a
   placeholder.** The grid filters slots by grade. Since teachers can
   teach across bands, this is wrong in edge cases. The v1.1 fix is to
   compute the union of applicable slots from the streams the teacher
   actually touches.

3. **Teaching readiness checks are not yet registered.** The readiness
   system landed in File 2 of Domain 3, but the four teaching-related
   actions (`teaching.create_allocation`, `teaching.generate_timetable`,
   `teaching.publish_timetable`, `teaching.amend_timetable`) are not
   registered in the registry because `ReadinessSnapshot` does not yet
   include Domain 3 data. Registering them requires extending the
   snapshot to read `subjects`, `allocations`, and the published
   `timetable_version` — a v1.1 task.

4. **The health dashboard shows only Identity, Academic, and People
   sections.** Same reason as #3. The Teaching section will appear once
   the readiness checks are registered.

5. **`LinkGuardianDialog` in Domain 2 still passes `availableGuardians={[]}`.**
   Carried forward from Domain 2's frozen list. Not a Domain 3 concern.

None of these block Domain 4. All are additive.

## Downstream consumers of this domain

| Domain | What it imports | Introduced in |
|---|---|---|
| (none yet) | — | — |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |