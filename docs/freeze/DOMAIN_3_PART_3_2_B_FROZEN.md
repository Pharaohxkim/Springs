# Domain 3 — Teaching — Part 3.2B: Workload, substitutes, home sections, slot contributions — FROZEN

**Status:** Frozen at **v1.0.0** (Part 3.2B)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

Completes Part 3.2. With 3.2A (allocations core) and 3.2B (this), Part 3.2
of Domain 3 is complete. Only Part 3.3 (Timetable) remains for the domain.

## Verified invariants

### New RPCs (7)
- `teaching_list_teacher_workload()` — admin workload dashboard data
- `teaching_profile_is_teaching(profile_id)` — cheap pre-check for slot
  contribution gating
- `teaching_list_substitute_candidates(allocation_id)` — eligible
  substitutes with current workload; excludes the primary teacher
- `teaching_create_substitute(...)` — validates dates, overlap, eligibility;
  refuses the primary teacher as their own substitute
- `teaching_list_substitutes(active_only, from, to)` — with computed
  `is_active` / `is_upcoming` / `is_past` flags
- `teaching_get_substitute(id)` — single-substitute detail for drawer
- `teaching_delete_substitute(id)` — removes and audits

### Substitute invariant
- Cannot substitute the primary teacher of the allocation
- Cannot overlap with an existing substitute on the same allocation
- Substitute must be eligible (active staff + teaching role)
- Reason is optional but recorded
- Skip periods array (smallint[]) records which periods are uncovered
- All checks enforced server-side; frontend validates dates for UX

### Workload thresholds
- Soft min = 12 periods/week (under-loaded flag)
- Soft max = 30 periods/week (over-loaded flag)
- Hardcoded as UI constants in `WorkloadPill` and `WorkloadSummaryCards`
- Configurable per school in a future part

### pg_notify channel — extended
`teaching_events` now fires:
- `substitute.created`
- `substitute.deleted`
- (existing: `subject.created/updated`, `allocation.created/updated/toggled/bulk_allocated/cloned`)

### Domain 2 patch
`StaffDetailPage` gained the Phase M-mandated `<DetailSlots entity="staff">`
render. Domain 2 bumps to v1.1.1 — no schema, no API changes, UI-only.

## Public API (v1.0.0)

### Types
`TeacherWorkloadItem`, `SubstituteCandidate`, `SubstituteItem`,
`CreateSubstitutePayload`.

### Hooks
`useTeacherWorkload()`, `useProfileIsTeaching(profileId)`,
`useSubstitutes(args)`, `useSubstituteCandidates(allocationId)`,
`useCreateSubstitute()`, `useDeleteSubstitute()`.

### Components (in-domain)
`WorkloadSummaryCards`, `WorkloadTable`, `SubstituteRow`,
`SubstituteFormDrawer`, `TeachingAdminHomeSection`,
`SubjectTeacherHomeSection`, `ClassTeacherHomeSection`,
`StreamTeachingTeamSection`, `StaffTeachingScheduleSection`,
`UserTeachingScheduleSection`.

### Pages
- `/teaching/workload` — admin dashboard
- `/teaching/substitutes` — active / upcoming / past with create flow
  from allocation drawers

### Home primary sections registered
- `teaching.admin-overview` (scope: admin) — 5 quick actions with live stats
- `teaching.subject-teacher-overview` (scope: subject_teacher) — "My teaching"
  panel (renders null if no allocations)
- `teaching.class-teacher-overview-under-subject` (scope: subject_teacher) —
  "My classes" panel (renders null if no class-teacher streams)
- `teaching.class-teacher-overview` (scope: class_teacher) — "My classes" only

The dual registration under `subject_teacher` handles the common case of a
teacher who is both a class teacher AND a subject teacher: they see both
"my teaching" and "my classes" stacked. A pure subject teacher sees only
"my teaching" (the class panel returns null). A pure class teacher gets
`class_teacher` primary scope → only "my classes".

### Slot contributions
| Entity | Section ID | Order | Permission |
|---|---|---|---|
| stream | teaching-team | 150 | teaching.allocation.read |
| staff | teaching-schedule | 150 | teaching.allocation.read |
| user | teaching-schedule | 150 | teaching.allocation.read |

All three render as sections (not tabs) — invisible when returning null,
which handles the non-teacher-user and non-teaching-staff cases cleanly.

## UI decisions
- Workload dashboard: sortable table + summary cards + flagged-only filter
  + search. Full-width.
- Substitutes page: tab-filtered list (Active / Upcoming / Past / All) with
  inline actions. Full-width.
- Substitute creation flow: opened from an allocation's detail drawer (or,
  in 3.3, from the timetable amends flow). Drawer shows primary teacher
  workload side-by-side with candidate workload; skip-periods input is
  explicit and optional.
- Home primary sections: admin gets a 5-tile action grid; subject teacher
  gets a subject-card grid with workload pill; class teacher gets a
  stream-card grid.
- Slot sections: styled to match existing sections (Domain 2 roster, etc.);
  no deviation from the register design language.

## Deferred
1. **Substitute candidate conflict warnings** — the candidate list doesn't
   yet detect "this teacher is already substituting for someone else at the
   same period". That's timetable-conflict territory; wired in 3.3.
2. **Bulk substitute creation** — one at a time only. If admins need "sub
   for all 8 absent teachers", that's v3.2.x.
3. **Substitute notifications** — no in-app notification when a substitute
   is created. Domain 8 will subscribe to `teaching_events` and fan out.
4. **Workload threshold configuration** — hardcoded 12/30. School-configurable
   in a future settings patch.
5. **Auto-load-balancing suggestions** — the workload dashboard shows
   current loads; a "suggest rebalance" button is v3.2.x.

## Downstream consumers
- **Domain 4 (Assessment):** `teaching_allocations` for teacher-owns-marks;
  `teaching_substitutes` for substitute-teaches-marks resolution.
- **Domain 5 (Attendance):** same allocation read; substitutes expand to
  "who's responsible for this register today".
- **Domain 8 (Communication):** `teaching_events` channel to fan out
  substitute and workload notifications.
- **Domain 10 (Analytics):** `teaching_list_teacher_workload()` for
  distribution KPIs.

## Open entries for downstream domains
- **D-54** — `teaching_allocations` read by Domain 4/5 for ownership —
  **resolved at 3.2B freeze**.
- **D-57** — `teaching_list_subjects_for_stream` helper — not needed;
  `teaching_get_stream_allocation_summary` covers the use case.

## A6 updates
- **D-54** — resolved.
- **D-59** — `teaching_profile_is_teaching` helper for user slot gating —
  **resolved at 3.2B freeze**.
- **D-60** — `substitute.created` / `substitute.deleted` events on
  `teaching_events` channel — **resolved at 3.2B freeze**.

## Revision history
- v1.0.0 — 2026-12-02 — Part 3.2B initial freeze. Part 3.2 complete.