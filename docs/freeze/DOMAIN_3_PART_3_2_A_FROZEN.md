# Domain 3 — Teaching — Part 3.2A: Allocations (backend + admin UI) — FROZEN

**Status:** Frozen at **v1.0.0** (Part 3.2A)
**Frozen on:** 2026-12-01
**Freeze authority:** Springs Connect v2 architecture

Part 3.2 ships in two deliveries. This freeze covers **3.2A**: schema,
RPCs, admin allocations list, stream editor, teacher view, and the shared
read-only page for teachers. **3.2B** (workload dashboard, substitutes,
home primary sections, slot contributions) freezes separately.

## Verified invariants

### Schema
- `public.teaching_allocations` — one active teacher per (stream, subject)
  via partial unique index. Fields: `stream_id`, `subject_id`,
  `teacher_profile_id`, `periods_per_week`, `is_active`.
- `public.teaching_substitutes` — date-range per-allocation substitutes
  with `skip_periods smallint[]` and `reason`. RPCs come in 3.2B.

### Permissions
3.1 already added: `teaching.subject.update`, `teaching.subject.deactivate`,
`teaching.allocation.substitute`, `teaching.workload.read_all`.
3.2A does not add any new permissions.

### RPCs (12)
- `teaching_is_eligible_teacher(profile_id)` — active staff + teaching role
- `teaching_list_eligible_teachers()` — teachers with current workload
- `teaching_list_allocations(filters)` — scoped via `identity_get_my_scope`
- `ta_stream_allowed(stream_id, stream_ids, actor)` — internal scope helper
- `teaching_get_stream_allocation_summary(stream_id)` — one stream's full
  picture: curriculum subjects + current allocations + summary counts
- `teaching_get_teacher_allocations(profile_id)` — one teacher's view
- `teaching_get_allocation(id)` — drawer detail with substitutes
- `teaching_create_allocation(...)`
- `teaching_update_allocation(id, patch)` — teacher + periods
- `teaching_set_allocation_active(id, is_active)`
- `teaching_bulk_allocate(stream_id, rows)` — one transaction, N subjects
- `teaching_clone_allocations(from_year, to_year)` — year-to-year copy

### Scoping
- `teaching_list_allocations` filters to streams the caller is class
  teacher of, OR to their own teacher allocations, unless `is_admin`.
- Stream summary checks scope: admin OR class teacher of that stream OR
  teacher with an active allocation there.
- Teacher allocations require `teaching.workload.read_all` if reading a
  teacher other than self.

### pg_notify channel
`teaching_events` fires `allocation.created`, `allocation.updated`,
`allocation.toggled`, `allocation.bulk_allocated`, `allocation.cloned`.

## Public API (v1.0.0)

### Types
`EligibleTeacher`, `AllocationRow`, `StreamMeta`, `AllocationListResult`,
`StreamAllocationSubject`, `StreamAllocationSummary`, `TeacherAllocationRow`,
`TeacherAllocationView`, `AllocationDetail`, `BulkAllocateRow`,
`BulkAllocateResult`, `CloneAllocationsResult`.

### Hooks
`useEligibleTeachers()`, `useAllocations(args)`,
`useStreamAllocationSummary(id)`, `useTeacherAllocations(id)`,
`useAllocation(id)`, `useCreateAllocation()`, `useUpdateAllocation()`,
`useSetAllocationActive()`, `useBulkAllocate()`, `useCloneAllocations()`.

### Components (in-domain)
`AllocationStreamGroup`, `AllocationByTeacherGroup`, `AllocationRow`,
`AllocationTeacherPicker`, `AllocationDetailDrawer`,
`BulkAllocateDrawer`, `CloneAllocationsDrawer`, `WorkloadPill`.

### Pages (role-segregated)
- `pages/AllocationsEntryPage.tsx` — dispatcher
- `pages/admin/AllocationsListPage.tsx` — full admin list with by-stream /
  by-teacher toggle, filters, clone drawer
- `pages/admin/StreamAllocationEditorPage.tsx` — full-width editor for one
  stream
- `pages/admin/TeacherAllocationViewPage.tsx` — one teacher's allocations
- `pages/shared/MyAllocationsPage.tsx` — read-only view for teacher's own

## UI decisions
- Full-width (`size="full"`) for both list and stream editor.
- Filters at top; view toggle (By stream / By teacher).
- By-stream view: collapsible stream groups showing assigned count vs
  curriculum count with inline teacher pickers and periods inputs.
- By-teacher view: collapsible teacher groups showing total workload pill.
- Stream editor: matrix-style table with suggested vs actual periods,
  inline teacher picker per subject, bulk-allocate button, stat cards at top.
- Shortcuts: `/` focus filter, `v` toggle view, `r` refresh.

## Deferred to 3.2B
1. `/teaching/workload` dashboard (all teachers) — after workload RPCs land.
2. `/teaching/substitutes` list + creation drawer.
3. Home primary sections (Admin overview update, Subject teacher "My subjects", Class teacher "My class").
4. Slot contributions: `entity="staff"` (Teaching schedule),
   `entity="stream"` (Teaching team tab), `entity="user"` (Teaching schedule).
5. Freeze of 3.2B + A6 updates D-54, D-57.

## What downstream inherits
- Domain 4 (Assessment): `teaching_allocations` to resolve which teacher
  owns (subject, stream) for mark entry.
- Domain 5 (Attendance): same for register ownership.

## Revision history
- v1.0.0 — 2026-12-01 — Part 3.2A initial freeze.