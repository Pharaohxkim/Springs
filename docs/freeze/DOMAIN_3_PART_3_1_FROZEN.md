# Domain 3 — Teaching — Part 3.1: Subjects — FROZEN

**Status:** Frozen at **v1.0.0** (Part 3.1)
**Frozen on:** 2026-12-01
**Freeze authority:** Springs Connect v2 architecture

Domain 3 ships in three parts. This document freezes Part 3.1 (Subjects).

## What this means

Part 3.1 delivers the subject catalog: what the school teaches, which
grades take which subject, and how many periods per week each subject
is expected to occupy. It's the foundation for allocations (3.2) and
timetables (3.3).

## Verified invariants

### Schema
- `public.subjects` — code, name, description, color, is_academic,
  is_active. Unique on `(school_id, upper(code))` and `(school_id, lower(name))`.
- `public.subject_grades` — grade × subject assignment with
  periods_per_week_suggested (1..30), is_optional. Unique on
  `(subject_id, grade_id)`.
- Seed: 15 subjects (Kenya CBC: English, Kiswahili, Mathematics,
  Science, Social Studies, CRE, IRE, Creative Arts, PE, Agriculture,
  Business Studies, Pre-Technical Studies, Environmental, Hygiene &
  Nutrition, Language Activities). Grade-band assignments seeded for all
  12 grades; admin can override any assignment.

### 4 new permissions
- `teaching.subject.update`
- `teaching.subject.deactivate`
- `teaching.allocation.substitute` (reserved for 3.2)
- `teaching.workload.read_all` (reserved for 3.2)

Role grants: principal gets all 4; deputy gets `allocation.substitute` only.

### RPCs (10)
- `teaching_list_subjects(search, grade_id, academic_only, include_inactive)`
- `teaching_get_subject(id)` — returns subject + grade_assignments
- `teaching_list_grade_subject_matrix()` — full grid for the matrix page
- `teaching_get_curriculum_for_stream(stream_id)` — subjects expected for the stream's grade (used by 3.2)
- `teaching_create_subject(code, name, description, color, is_academic)`
- `teaching_update_subject(id, patch)` — code is immutable
- `teaching_set_subject_active(id, is_active)`
- `teaching_set_subject_grade(subject_id, grade_id, is_assigned, periods_per_week, is_optional)` — upsert or delete
- `teaching_copy_grade_subjects(from_grade_id, to_grade_id, merge)` — bulk copy
- `teaching_suggest_subject_color(code)` — deterministic from a 12-color palette

### RLS
`subjects` and `subject_grades`: SELECT requires `teaching.subject.read`.
Writes go exclusively through RPCs.

### pg_notify channel
- `teaching_events` — `subject.created`, `subject.updated` (D-56).

## Public API (v1.0.0)

### Types
`SubjectListItem`, `SubjectDetail`, `SubjectGradeAssignment`,
`GradeMatrixSubject`, `GradeMatrixGrade`, `GradeMatrixAssignment`,
`GradeSubjectMatrix`, `CurriculumSubject`, `CreateSubjectPayload`,
`UpdateSubjectPatch`.

### Hooks
`useSubjects(args)`, `useSubject(id)`, `useGradeSubjectMatrix()`,
`useCurriculumForStream(streamId)`.

### Components (in-domain)
`SubjectForm`, `SubjectColorPicker`, `GradeSubjectMatrix`,
`SubjectsAdminHomeSection`.

### Pages (role-segregated — the new pattern)
- `pages/SubjectsEntryPage.tsx` — role dispatcher
- `pages/admin/SubjectsListPage.tsx` — full-control list
- `pages/admin/SubjectDetailPage.tsx` — detail with editable grade assignments
- `pages/admin/GradeSubjectsMatrixPage.tsx` — full-width matrix
- `pages/shared/SubjectCatalogPage.tsx` — read-only catalog for teachers/students

## Role-tailored behaviour

| Role | Home primary section | `/teaching/subjects` → |
|---|---|---|
| Admin (teaching.subject.update) | "Teaching" panel with 2 quick actions | `SubjectsListPage` |
| Deputy / teacher / student (teaching.subject.read) | Widget only; primary section arrives in 3.2 / 3.3 | `SubjectCatalogPage` |
| Bursar / guardian | No teaching home section | 403 on all routes |

## UI decisions
- `PageWrapper size="full"` (new size) used for `SubjectsListPage` and
  `GradeSubjectsMatrixPage`. `max-w-none` — no centered column.
- Matrix is horizontal-scroll on mobile; sticky first column and header.
- Grade band coloring (brass/petrol/info/ok) differentiates pre-primary,
  lower primary, upper primary, junior secondary.

## Deferred items
1. **Subject deletion** — deactivation only. `teaching.subject.deactivate`.
2. **Bulk-add subjects to grade** — admin can copy from another grade; bulk-add is a v3.1.x refinement.
3. **Subject descriptions in rich text** — plain text only.
4. **Attendance of curriculum changes over years** — history is not tracked. If a subject is unassigned from a grade, the change is logged via `fn_permission_audit` but no historical snapshot. Deferred to v3.1.x.
5. **Per-stream curriculum override** — curriculum is per-grade; per-stream (opt-in subjects for one stream) is 3.2 territory (via allocation).

## Downstream consumers
- 3.2 (Allocations): `teaching_get_curriculum_for_stream` for the allocation form, `teaching_list_subjects` for pickers.
- 3.3 (Timetable): `subjects.color` for cell coloring.
- Domain 4 (Assessment): `subjects.is_academic` filter — only academic subjects get exams.
- Domain 7 (Finance): read-only subject context for per-subject fees if ever added.

## Open entries for downstream domains
- **D-54** — `teaching_allocations` read by Domain 4/5 — resolves at 3.2 freeze.
- **D-55** — `timetable_slots` read by Domain 4/5 — resolves at 3.3 freeze.
- **D-56** — `teaching_events` channel — resolved at 3.1 freeze.
- **D-57** — `teaching_list_subjects_for_stream` helper — resolves at 3.2 freeze.
- **D-58** — `teaching_get_teacher_timetable` helper — resolves at 3.3 freeze.

## Revision history
- v1.0.0 — 2026-12-01 — Part 3.1 initial freeze.