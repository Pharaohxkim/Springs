# Domain 4 — Assessment — Part 4.1: Foundation — FROZEN

**Status:** Frozen at **v1.0.0** (Part 4.1)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

Domain 4 ships in six parts. Part 4.1 delivers the full schema, grade
scales, exam seeding, permissions, and the initial admin UI.

## What this means

Part 4.1 establishes the data model that every subsequent part builds on.
It also delivers a working exam-management surface: seed on term creation,
list, view, and grade scale management.

Mark entry, review, publishing, and report cards land in Parts 4.2–4.5.

## Verified invariants

### Schema (14 tables)
- `grade_scales`, `grade_scale_bands` — with is_default partial unique
- `assessment_settings` — singleton
- `exams` — with `is_active`, `deactivation_*`, `current_version_id`
- `exam_versions` — with `(exam_id, version_number)` unique
- `exam_streams` — per (exam, stream) marker + reviewer assignment
- `exam_subjects` — per (exam, subject) config with `has_sections`, `sections` jsonb
- `exam_subject_status` — per (exam, stream, subject) workflow state
- `marks` — with `subject_comment`, `version_id`, `is_active`
- `exam_reviews` — review action log
- `exam_snapshots` — per (exam, stream, version) frozen payload
- `exam_comments` — class teacher + principal comments per (exam, student)
- `exam_audit_batches` — session-level mark entry audit
- `report_card_instances` — per (exam, student) with verification code
- `assessment_exam_readiness_checks` — registry

### 9 new permissions + role bundles
- `assessment.exam.reopen_window`
- `assessment.exam.assign_markers`
- `assessment.exam.assign_reviewers`
- `assessment.exam.comment.write`
- `assessment.exam.comment.principal`
- `assessment.exam.audit.read`
- `assessment.exam.export`
- `assessment.grade_scale.manage`
- `assessment.exam.deactivate`

Role grants:
- Principal: everything except `comment.write`
- Deputy: `assign_markers`, `assign_reviewers`, `audit.read`, `export`
- Class teacher: `comment.write`, `export`

### Grade scales seeded
- Kenya 8-4-4 (12 bands, A→E, 12→1 points) — set as default
- CBC 2025 (8 bands, EE1→BE2, 8→1 points)

### Exam seeding trigger
`assessment_seed_exams_on_term_insert` fires AFTER INSERT on `academic_terms`.
Creates 3 exams per term: opener, midterm, end-of-term (or end-of-year if
term sequence = 3). Placeholder dates derived from term start/end. Status = `draft`.
Gated by `assessment_settings.auto_seed_exams_on_term_create`.

### Readiness checks seeded
5 checks registered in `assessment_exam_readiness_checks` — 2 blocking for
`close` phase (markers assigned, subjects configured), 2 blocking + 1 warning
for `open` phase (submitted, reviewed, no unexplained zeros).

### RPCs (15)
- `assessment_get_current_exam`
- `assessment_list_grade_scales`, `_get_grade_scale`, `_create_grade_scale`,
  `_update_grade_scale`, `_set_default_grade_scale`
- `assessment_get_settings`, `_update_settings`
- `assessment_list_exams`, `_get_exam`, `_create_exam`, `_update_exam`,
  `_deactivate_exam`, `_reactivate_exam`
- `assessment_seed_exams_for_term` (trigger helper)

### RLS
All 14 tables have read policies gated by `assessment.exam.read`.
`exam_reviews` also readable by `assessment.exam.audit.read`.
`exam_audit_batches` readable by `assessment.exam.audit.read` OR the marker.
`report_card_instances` gated by `assessment.report_card.read`.

### pg_notify channel
`assessment_events` — `exam.created`, `exam.updated`.

## Public API (v1.0.0)

### Types
`ExamType`, `ExamStatus`, `ExamSubjectStatus`, `GradeScale`, `GradeScaleBand`,
`GradeScaleDetail`, `AssessmentSettings`, `ExamListItem`, `ExamListPage`,
`ExamDetail`, `CurrentExam`.

### Constants
`EXAM_TYPE_LABELS`, `EXAM_STATUS_LABELS`, `EXAM_STATUS_TONES`.

### Hooks
`useCurrentExam`, `useExams(args)`, `useExam(id)`, `useGradeScales`,
`useGradeScale(id)`, plus mutations.

### Pages
- `/assessment` — landing (current exam, recent list, quick actions)
- `/assessment/exams` — full list with filters
- `/assessment/exams/:id` — detail with tabs (Overview complete; other tabs
  are 4.2 stubs)
- `/assessment/grade-scales` — list
- `/assessment/grade-scales/:id` — editor (band table, add/remove, save)

## Deferred to subsequent parts
- Part 4.2: timeline editing, allocations, readiness framework runtime,
  publish workflow (draft button), `/assessment/exams/:id/timeline`,
  `/allocations`, `/readiness`
- Part 4.3A: mark entry RPCs
- Part 4.3B: mark entry UI (grid, keyboard nav, mobile)
- Part 4.4: review page, return flow, publish flow, reopen flow,
  version history, `/assessment/review`
- Part 4.5: report card template, PDF pipeline, snapshots,
  `report_card_instances` fill, student/guardian views, QR verification

## Downstream consumers (post-freeze)
- Domain 5 (Attendance): `assessment_events` channel for "exam week" indicator
- Domain 8 (Communication): `assessment_events` for notification fan-out
- Domain 10 (Analytics): `exam_snapshots.payload` (Part 4.5)
- Domain 11 (Settings): Assessment settings tab (uses `assessment_get_settings`,
  `assessment_update_settings`)

## A6 additions
- `D-62` — `assessment_events` pg_notify channel — 5/8/10 → 4 — **resolved at 4.1**
- `D-63` — `exam_snapshots.payload` read by Domain 10 — 10 → 4 — resolves at 4.5
- `D-64` — Exam "exam week" indicator surface for Domain 5 — 5 → 4 — resolves at 4.2
- `D-65` — Custom (continuous) assessments deferred out of Domain 4 v1.0 — 4 internal
- `D-66` — `default_grade_scale_id` read by report card generator — 4 internal — resolves at 4.5

## Revision history
- v1.0.0 — 2026-12-02 — Part 4.1 initial freeze.