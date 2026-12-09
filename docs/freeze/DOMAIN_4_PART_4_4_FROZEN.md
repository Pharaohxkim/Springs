# Domain 4 — Assessment — Part 4.4: Review, publish, reopen, versions — FROZEN

**Status:** Frozen at **v1.0.0** (Part 4.4)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

The workflow completion: deputy/principal review queue, per-subject
approve/return/waive, publish with typed confirmation and snapshot
generation, reopen with reason, and version history.

## What this means

The assessment workflow is now end-to-end:
draft → scheduled → entry_open → entry_closed → review_in_progress → published
with reopen re-entering the loop. Every publish produces a numbered, immutable
version. Historical versions and their report cards preserved.

## Verified invariants

### Review actions
- `assessment_approve_subject` — `submitted → reviewed`, records `approved`
  in `exam_reviews`, notifies marker
- `assessment_return_subject` — `submitted → returned` with required reason
  (≥10 chars), records `returned` + reason, notifies marker
- `assessment_waive_subject` — `submitted → reviewed` with waiver (reason ≥20
  chars), records `waived` + reason, no marker notification
- All require `assessment.exam.review_marks` (principal, deputy, super_admin)

### Review visibility
Queue filters to cells where:
- Status is `submitted`, `reviewed`, `returned`, or `published`
- Caller is admin OR assigned reviewer OR no reviewer assigned (any deputy/principal)

### Publish flow (atomic)
1. Requires `assessment.exam.publish` (principal, super_admin) and exam in
   `review_in_progress`
2. Readiness open-phase all blocking checks pass
3. No cell in `pending`, `in_progress`, `returned`, or `submitted`
4. Create `exam_versions` row
5. Freeze all `marks.version_id = new_version_id`
6. Set `exam_subject_status.status = 'published'` where `reviewed`
7. Set `exam.status = 'published'`, `exam.current_version_id`
8. Build per-stream `exam_snapshots` with:
   - exam_meta, stream_meta, grade_meta
   - class_stats per subject (mean/count/high/low)
   - students array with per-subject breakdown (rank, deviation, comment,
     teacher), per-student stream_position, grade_position, mean_grade,
     comments
   - grade_distribution
9. Create `report_card_instances` per student with unique verification code
   and version_id
10. Notify admins + markers
11. Emit `exam.published` event

### Reopen flow
- Requires `assessment.exam.reopen_window` (principal, super_admin) and
  reason ≥10 chars
- Requires exam in `published` state
- Nulls `marks.version_id = old_version_id` (marks revert to editable)
- Sets `exam_subject_status.status = 'in_progress'` where `published`
- Sets `exam.status = 'entry_open'`, `exam.current_version_id = null`
- Notifies markers
- Historical `exam_snapshots` and `report_card_instances` preserved

### Version history
`assessment_list_versions(exam_id)` returns all published versions with
snapshot count and report card count. `is_current` flag on the latest.

`assessment_get_version_snapshot(version_id)` returns per-stream snapshot
payloads for a specific version.

### report_card_instances
- `version_id` column added
- Unique key: `(exam_id, student_id, version_id) where version_id is not null`
- `verification_code` remains globally unique (6 chars from
  `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`)
- `verification_url` = `https://verify.springs.ac.ke/r/{code}` (configurable
  in v4.x)

### Notifications
- `emit_notification` on approve, return, publish, reopen
- Best-effort (wrapped in exception handlers)

### pg_notify channel — extended
`assessment_events` gains:
- `exam.review_approved`
- `exam.review_returned`
- `exam.review_waived`
- `exam.published`
- `exam.reopened`

## Public API (v1.0.0)

### Types
`ReviewQueueCell`, `ReviewRosterEntry`, `ReviewDetail`,
`ExamVersionSummary`, `VersionSnapshot`, `PublishResult`, `ReopenResult`.

### Hooks
`useReviewQueue(examId)`, `useReviewDetail(examId, streamId, subjectId)`,
`useApproveSubject()`, `useReturnSubject()`, `useWaiveSubject()`,
`useVersions(examId)`, `useVersionSnapshot(versionId)`,
`usePublishExam()`, `useReopenExam()`.

### Pages
- `/assessment/review` — review queue (grouped by class, filterable by
  status, publish button when ready)
- `/assessment/review/:examId/:streamId/:subjectId` — review detail with
  stats, distribution, roster, action bar, history
- Exam detail Versions tab (populated)
- Timeline tab Reopen now routes through `ReopenDrawer` (marks version_id
  null-out)

### Components
`PublishDrawer`, `ReopenDrawer`, `AssessmentReviewHomeSection`.

### Home primary sections
`assessment.review-deputy` (scope: admin) — pending review count + top 3

## Deferred to subsequent parts
- Report card PDF template + generation — Part 4.5
- Snapshot consumption by Domain 10 — Part 4.5
- Student/guardian result views — Part 4.5
- Verification QR page (`/r/{code}`) — Part 4.5

## Downstream consumers
- Domain 5 (Attendance): `exam.published` event
- Domain 8 (Communication): `exam.published`, `exam.reopened` events for
  fan-out to students/guardians
- Domain 10 (Analytics): `exam_snapshots.payload`

## A6 additions
- **D-68** — `exam.published` event consumed by Domain 8 — resolves at 4.5
- **D-69** — `exam.reopened` event — resolves at 4.5

## Revision history
- v1.0.0 — 2026-12-02 — Part 4.4 initial freeze.