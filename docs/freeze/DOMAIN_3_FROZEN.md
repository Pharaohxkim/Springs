# Domain 3 — Teaching — FROZEN

**Status:** Frozen at **v1.0.0**
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

Domain 3 shipped across three parts, each frozen independently:
- 3.1 Subjects (frozen v1.0.0)
- 3.2 Allocations (frozen v1.0.0, parts A and B)
- 3.3 Timetable (frozen v1.0.0, parts A and B)

This document is the domain-level freeze, consolidating the contract.

## What this means

Domain 3 owns the school's academic operations fabric:
- **Subjects** — the catalog, per-grade curriculum assignments, periods/week
  suggestions
- **Allocations** — one teacher per (stream, subject), with substitutes
  for absences
- **Timetable** — per-day templates, published versions with snapshot
  semantics, conflict detection, generation
- **Workload** — derived from allocations, admin dashboard

Boundaries:
- Does not own streams/grades (Domain 1)
- Does not own teacher identities (Domains 0, 2)
- Does not own exams, attendance, or content

## Public API (v1.0.0) — summary

### Types
~40 types across subjects, allocations, workload, substitutes, timetable
drafts, timetable views, teacher week.

### Hooks
- Subjects: `useSubjects`, `useSubject`, `useGradeSubjectMatrix`,
  `useCurriculumForStream`
- Allocations: `useAllocations`, `useStreamAllocationSummary`,
  `useTeacherAllocations`, `useAllocation`, `useEligibleTeachers`,
  `useCreateAllocation`, `useUpdateAllocation`, `useSetAllocationActive`,
  `useBulkAllocate`, `useCloneAllocations`
- Workload: `useTeacherWorkload`, `useProfileIsTeaching`
- Substitutes: `useSubstitutes`, `useSubstitute`, `useSubstituteCandidates`,
  `useCreateSubstitute`, `useDeleteSubstitute`
- Timetable draft: `useTimetableTemplates`, `useTimetableTemplate`,
  `useTimetableRooms`, `useTimetableOverview`, `useStreamTimetableDraft`,
  `useTimetableConflicts`, `useGenerateDraft`, `usePublishTimetable`,
  `useAmendFromPublished`
- Timetable views: `useStreamTimetable`, `useTeacherTimetable`,
  `useMyTimetable`, `useStreamTimetableHistory`, `useVersionSlots`

### Role-tailored pages
| Page | Role | Type |
|---|---|---|
| `/teaching/subjects` | Admin | Editor (dispatcher: catalog for non-admin) |
| `/teaching/subjects/matrix` | Admin | Grid |
| `/teaching/subjects/:id` | Admin | Detail |
| `/teaching/allocations` | Admin | Split-view list (dispatcher: my view for teachers) |
| `/teaching/allocations/stream/:id` | Admin | Editor |
| `/teaching/allocations/teacher/:id` | Admin | Detail |
| `/teaching/workload` | Admin | Dashboard |
| `/teaching/substitutes` | Admin/Deputy | List |
| `/teaching/timetable` | Admin | Landing (stream status list) |
| `/teaching/timetable/templates` | Admin | List |
| `/teaching/timetable/templates/:id` | Admin | Editor |
| `/teaching/timetable/rooms` | Admin | List |
| `/teaching/timetable/stream/:id` | Dispatched | Editor (admin) or read-only (teacher) |
| `/teaching/timetable/view/:id` | Any with scope | Read-only stream view |
| `/teaching/timetable/me` | Any teacher | Personal week |
| `/teaching/timetable/teacher/:id` | Admin | Teacher week (admin view) |

### Home primary sections
| Scope | Section | Shows |
|---|---|---|
| admin | `TeachingAdminHomeSection` | 6 quick actions with live stats |
| subject_teacher | `SubjectTeacherHomeSection` | Today's classes + subject cards |
| subject_teacher | `ClassTeacherHomeSection` | Stream's today + class cards |
| class_teacher | `ClassTeacherHomeSection` | Stream's today + class cards |
| student | `StudentHomeSection` | Today's timetable (own stream) |
| guardian | `GuardianHomeSection` | Today for each child |

### Slot contributions
| Entity | Section | Component |
|---|---|---|
| stream | teaching-team | StreamTeachingTeamSection |
| stream | timetable | StreamTimetableSection |
| student | timetable | StudentTimetableSection |
| staff | teaching-schedule | StaffTeachingScheduleSection |
| staff | weekly-schedule | StaffWeeklyScheduleSection |
| user | teaching-schedule | UserTeachingScheduleSection |
| user | weekly-schedule | UserWeeklyScheduleSection |

### Events (pg_notify channel `teaching_events`)
`subject.created`, `subject.updated`, `allocation.created`,
`allocation.updated`, `allocation.toggled`, `allocation.bulk_allocated`,
`allocation.cloned`, `substitute.created`, `substitute.deleted`,
`timetable.draft_generated`, `timetable.published`.

### Helpers exported for downstream
- `teaching_profile_is_teaching(profile_id)`
- `teaching_can_view_stream_timetable(stream_id)`
- `teaching_effective_template_for_stream(stream_id)`
- `teaching_get_stream_timetable(stream_id, as_of_date)`
- `teaching_get_teacher_timetable(profile_id, week_start)`

## Cross-domain reads
- Domain 0: `auth.users`, `identity_profiles`, `user_roles`, `roles`
- Domain 1: `academic_streams`, `academic_grades`, `academic_years`
- Domain 2: `staff_records` (teacher resolution), `students` (roster)
- Student and guardian home views consume Domain 2's
  `useMyStudentScheduleContext` and `useMyGuardianScheduleContexts` public
  hooks; the People API enforces account/role scoping in migration `0031`.

## What downstream domains inherit

### Domain 4 (Assessment)
- `teaching_allocations` — resolve which teacher owns which
  (stream, subject) for mark entry
- `timetable_slots` — for exam period scheduling
- `teaching_get_stream_timetable` — for exam-block conflict checks
- **D-54, D-55** resolved

### Domain 5 (Attendance)
- `teaching_allocations` — register ownership
- `timetable_slots` — register timing
- `teaching_substitutes` — substitution coverage on register day
- `teaching_can_view_stream_timetable` — reuse for register permission check
- **D-54, D-55** resolved

### Domain 7 (Finance)
- Read-only subject context for per-subject fees if ever needed

### Domain 8 (Communication)
- `teaching_events` channel — publishes/substitutes fan out
- **D-60, D-61** resolved

### Domain 10 (Analytics)
- `teaching_list_teacher_workload()` — teacher load distribution KPIs
- `timetable_slots` — schedule utilization analysis

## Deferred items (documented)
1. **Bulk "publish all drafts"** — publish individually per stream. v3.3.x.
2. **Real constraint-solver generation** (CP-SAT) — current generation is
   greedy heuristic. v3.3.x.
3. **Recurring substitute patterns** ("every Monday" or "until end of term")
   — substitutes are per-date-range only. v3.2.x.
4. **Template cloning** — create new template from an existing one. v3.3.x.
5. **Room conflict blocking in substitutes** — substitute creation doesn't
   check room conflicts; only period-level teacher conflicts matter for
   coverage. v3.3.x for room-aware substitution.
6. **Student/guardian timetable history access** — they see latest published
   only; version history is admin/teacher only. v3.3.x if requested.
7. **Teacher cross-stream view of their own students** — a subject teacher
   can view a slot's roster but currently no dedicated "my students" list.
   v3.2.x.
8. **Time-slot conflict detection for substitutes at the exact period level**
   — current substitutes cover allocations wholesale; period-level
   substitutes are supported via `skip_periods` but not auto-detected for
   conflicts. v3.3.x.

## Downstream consumers of this domain
- Domains 4, 5, 7, 8, 10 as above.

## Open entries for downstream domains
- **D-54** — teaching_allocations read by 4/5 — resolved at 3.2B
- **D-55** — timetable_slots read by 4/5 — resolved at 3.3B
- **D-56** — teaching_events channel — resolved at 3.1
- **D-59** — teaching_profile_is_teaching — resolved at 3.2B
- **D-60** — substitute events — resolved at 3.2B
- **D-61** — timetable events — resolved at 3.3A
- **D-63** — People-owned schedule context API for Teaching self-service views — resolved at Domain 3 v1.0.1

## Revision history
- v1.0.0 — 2026-12-02 — Domain 3 complete. Parts 3.1, 3.2 (A+B), 3.3 (A+B)
  all frozen.
- v1.0.1 — 2026-12-03 — Teaching student and guardian home views now consume
  People-owned, self-scoped schedule context APIs instead of direct table reads.