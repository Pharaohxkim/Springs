# Domain 4 — Assessment — Part 4.2: Timeline, allocations, readiness — FROZEN

**Status:** Frozen at **v1.0.0** (Part 4.2)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

Part 4.2 delivers the exam workflow control plane: timeline editing, state
transitions with readiness gates, marker and reviewer assignment with dual
enforcement, and the live readiness dashboard.

## What this means

Admins can now schedule an exam end-to-end without mark entry: create from
seeded draft → configure dates → assign markers → open entry → close → begin
review. Mark entry (4.3) and publishing (4.4) consume these states.

## Verified invariants

### State machine
Full transition matrix enforced by `assessment_transition_exam`:

| From | Allowed to |
|---|---|
| draft | scheduled, cancelled |
| scheduled | draft, entry_open, cancelled |
| entry_open | entry_closed, cancelled |
| entry_closed | entry_open, review_in_progress, cancelled |
| review_in_progress | entry_open, entry_closed, published, cancelled |
| published | entry_open (reopen, requires reason + permission) |
| cancelled | draft |

Readiness gates:
- `scheduled → entry_open` requires close-phase all blocking checks to pass
- `review_in_progress → published` requires open-phase all blocking checks to pass

### Auto-seed on scheduling
`draft → scheduled` calls `assessment_seed_exam_data` which populates
`exam_streams`, `exam_subjects`, and `exam_subject_status`. Idempotent.

### Dual-assignment enforcement
`assessment_assign_marker` enforces:
- Teacher must be eligible (active staff + teaching role)
- If teacher has 0 existing classes in this exam → assign, mark `is_dual_assigned = false`
- If teacher has 1 → require `p_allow_dual = true`; mark both current + new as dual
- If teacher has 2 → reject

`assessment_unassign_marker` reverts `is_dual_assigned = false` on the
remaining class if the teacher had only 1 left.

### Readiness framework (parallel to Phase N's term framework)
5 evaluators registered:
- `assessment_eval_all_classes_assigned` (close, blocking)
- `assessment_eval_all_subjects_configured` (close, blocking)
- `assessment_eval_all_marks_submitted` (open, blocking)
- `assessment_eval_all_marks_reviewed` (open, blocking)
- `assessment_eval_no_zero_marks` (open, warning)

`assessment_evaluate_exam_readiness(exam_id, phase)` returns per-check status
with `{ok, message, details}`. Each returns a jump-to-fix-friendly message.

`assessment_register_exam_check(...)` (service_role only) lets future
domains extend the framework.

### Assessment_update_exam hardening
`assessment_update_exam` now rejects patches containing `status`. Status
changes must go through `assessment_transition_exam`. Prevents accidental
bypass of the state machine.

### pg_notify channel — extended
`assessment_events` now fires:
- `exam.state_transitioned`
- `exam.marker_assigned`
- `exam.marker_unassigned`
- `exam.data_seeded` (via audit)

## Public API (v1.0.0)

### Types
`ExamStreamRow`, `EligibleMarker`, `EligibleReviewer`, `ReadinessCheck`,
`ReadinessResult`, `StateTransitionResult`.

### Hooks
`useExamStreams(examId)`, `useEligibleMarkers(examId)`, `useEligibleReviewers()`,
`useAssignMarker()`, `useUnassignMarker()`, `useAssignReviewer()`,
`useTransitionExam()`, `useSeedExamData()`, `useExamReadiness(examId, phase)`.

### Pages
- Exam detail tabs: Timeline (editable dates + state buttons), Allocations
  (marker grid with dual-toggle), Readiness (close + open panels).

### Home primary section
`assessment.admin-overview` (scope: admin) — current exam, quick links.

## Deferred to Part 4.3+
- Mark entry (4.3A backend, 4.3B frontend)
- Review page (4.4)
- Publish flow with typed confirmation (4.4)
- Reopen flow (4.4)
- Versions tab content (4.4, once versions exist)
- Report cards (4.5)
- Marker/commenter home sections (4.3/4.4)

## Downstream consumers
- Domain 5 (Attendance): `assessment_events` for exam-week indicators (D-64
  now resolved at 4.2 — event kind `exam.state_transitioned` with
  to_status `entry_open` triggers the indicator)

## A6 additions
- **D-64** — Exam "exam week" indicator surface for Domain 5 — **resolved at 4.2**
- **D-67** — Readiness evaluator extension point
  (`assessment_register_exam_check`) — resolved at 4.2

## Revision history
- v1.0.0 — 2026-12-02 — Part 4.2 initial freeze.