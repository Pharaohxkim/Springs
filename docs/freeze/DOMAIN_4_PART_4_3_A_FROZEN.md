# Domain 4 — Assessment — Part 4.3A: Mark entry backend — FROZEN

**Status:** Frozen at **v1.0.0** (Part 4.3A)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

Part 4.3A delivers all mark-entry RPCs. Part 4.3B ships the entry page UI.

## What this means

The backend can now:
- Read entry data for any (exam, class, subject) with scope enforcement
- Save draft marks in batches with session-based audit
- Submit a subject for review with roster completeness validation
- Compute grades from the current default scale
- Configure section-split subjects

## Verified invariants

### Scope rules
- Read (`assessment_get_entry_data`): caller must be marker for the class, OR admin (`is_admin` in scope), OR class teacher of the stream
- Write (`assessment_save_marks_batch`): caller must have `assessment.exam.enter_marks` AND (be marker OR be admin)
- Submit (`assessment_submit_subject`): caller must have `assessment.exam.submit_marks` AND (be marker OR be admin)

Deputy has `assessment.exam.review_marks` but neither `enter_marks` nor `submit_marks` — cannot enter or submit. Reads only.

### Window guards
Marks editable only when:
- Exam status in `entry_open`, `entry_closed`, `review_in_progress` (not `published`, `cancelled`, `draft`, `scheduled`)
- Cell status in `pending`, `in_progress`, `returned` (not `submitted`, `reviewed`, `published`)
- If exam is NOT `entry_open`, cell must be `returned` (reopened)

### Grade computation
`assessment_compute_grade(scale_id, percentage)` returns `{grade, points}`.
- Percentage rounded to 2dp before lookup
- Uses default scale from `assessment_settings.default_grade_scale_id`
- Bands have no gaps (our seed guarantees this)
- Grades stored on `marks` at save time — later scale changes do NOT retroactively recompute

### Section-split subjects
`assessment_update_exam_subject_config` sets `has_sections`, `sections`, and recomputes `total_max_marks`.
- Sections sum to `total_max_marks` (percentage normalizes to /100)
- Config lock: cannot change once any cell in that subject has left `pending` status
- Save validates per-section marks against per-section max

### Absence
Stored as `raw_marks = NULL, sections = '[]', is_active = false`. Excluded from means. Report card displays "—" or "ABS".

### Submission
Requires every current roster student (active/suspended, in this stream) to have either:
- A mark row with `is_active = true AND total_marks IS NOT NULL`, OR
- An absent mark row with `is_active = false`

On submit:
- Status → `submitted`, `submitted_by`, `submitted_at` set
- `return_reason` cleared
- `exam_reviews` row written with `action = 'submitted'`
- Session audit batches marked `submitted = true`
- Reviewer (or all admins if no reviewer assigned) notified via `emit_notification`
- `assessment_events` fires `exam.subject_submitted`

### Audit batching
- Every save call must supply `session_id` (client-generated UUID, one per entry page load)
- One `exam_audit_batches` row per (exam, stream, subject, marker, session) via unique index `eab_session_uniq`
- Each save appends `changes` and increments `changed_count`
- Submit marks the batch `submitted = true`, sets `session_ended_at`

### pg_notify channel — extended
`assessment_events` gains `exam.subject_submitted`.

## RPC surface (6 functions)

### Reads
- `assessment_list_entries(exam_id)` — entries the caller can see
- `assessment_get_entry_data(exam_id, stream_id, subject_id)` — full entry page payload including roster, marks, stats, permissions

### Writes
- `assessment_update_exam_subject_config(exam_id, subject_id, max_marks, has_sections, sections)` — configure sections
- `assessment_save_marks_batch(exam_id, stream_id, subject_id, session_id, marks jsonb)` — batch save with per-row validation
- `assessment_submit_subject(exam_id, stream_id, subject_id)` — submit for review

### Helpers
- `assessment_compute_grade(scale_id, percentage)` — grade lookup from scale bands

## Batch save response
```json
{
  "saved": 12,
  "rejected": [{ "student_id": "uuid", "error": "Mark out of range (0–100)" }],
  "updated_marks": [
    { "student_id": "uuid", "mark_id": "uuid", "total_marks": 72, "percentage": 72.00, "grade": "B+", "points": 10, "is_absent": false }
  ]
}