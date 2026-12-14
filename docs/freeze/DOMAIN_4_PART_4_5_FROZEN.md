# Domain 4 — Assessment — Part 4.5: Report cards, student & guardian views — FROZEN

**Status:** Frozen at **v1.0.0** (Part 4.5)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

The closing part. Report card PDF generation via WeasyPrint, verification
codes and QR, student and guardian views of published results, verification
page (public), and the student detail slot.

## What this means

Domain 4 is complete. Every workflow state is executable end-to-end:
create → schedule → enter → submit → review → publish → view. Report cards
render as branded PDFs. Verification codes confirm authenticity for third
parties (employers, transfer schools, guardians without login).

## Verified invariants

### Auto-generation on publish
`report_card_instances` INSERT triggers `assessment_enqueue_report_card_render`,
which calls `enqueue_job('render_report_card', ...)`. So 4.4's
`assessment_publish_exam` automatically enqueues PDF rendering for every
student. No changes to 4.4's RPC.

### PDF handler
`backend/app/jobs/handlers/render_report_card.py`:
- Reads `report_card_instance_id, exam_id, student_id, version_id` from job params
- Fetches snapshot payload from `exam_snapshots` (version + stream)
- Extracts the student's entry from the payload
- Renders `report_card.html` with Jinja2 + WeasyPrint
- Uploads to `suzzie-springs-documents/report-cards/{exam_id}/{student_id}-v{version}.pdf`
- Updates `report_card_instances.pdf_storage_path, pdf_generated_at, pdf_size_bytes`
- Idempotent: skips if `pdf_generated_at` already set

### Verification
`assessment_verify_report_card(code)` — public (anon + auth), no RLS bypass
outside the function. Returns:
- `valid: boolean`
- On success: student name, admission, grade, stream, exam name, term,
  year, published date, version, summary (mean grade, total marks,
  position)

### Storage
- `report-cards/` prefix policy: readable by `assessment.report_card.read`
- Signed URLs generated client-side via `supabase.storage.createSignedUrl`
  (1 hour expiry)

### Student and guardian views
- `/assessment/results` — dispatcher: student → own list, guardian →
  children list, admin/teacher → landing page
- `/assessment/results/view/:studentId` — student's published exam list
  (guarded by `assessment.report_card.read` + scope check)
- `/assessment/results/view/:studentId/:examId` — full per-exam detail
  with subject breakdown, remarks, grade distribution, download button
- `/r/:code` — public verification page (no auth)
- Scope: student can view own; guardian can view linked children;
  admin/principal/deputy can view any; class teacher can view their class

### Slot contribution
`StudentResultsSlotSection` renders on `/people/students/:id` at order 180
(below Domain 3's timetable slot at 160, above future domains). Lists all
report cards for the student with per-exam download buttons.

### Home primary sections
- `assessment.student-results` (scope: student) — latest exam summary
- `assessment.guardian-results` (scope: guardian) — children list
- Both return null if no data (no empty panels)

### Report card PDF layout
Matches the Maai-Mahiu reference structure:
- Header: crest, school name, contact
- Banner: exam type + name
- Student: photo, name, admission, grade, stream, summary strip
  (mean grade, total marks, total points, stream position, overall position)
- Subjects table: subject name, marks, deviation (with +/- color), grade,
  rank, comment, teacher
- Remarks: class teacher + principal comments + signature line
- School dates (term dates)
- Verification: code + URL
- Motto footer

Deviations from the reference: charts skipped in PDF (rendered in web view),
QR code skipped (verification code + URL shown instead). Both are v4.5.x
enhancements.

## Public API (v1.0.0)

### Types
`StudentExamSummary`, `StudentSubjectResult`, `StudentExamResult`,
`MyChild`, `VerifiedReportCard`, `ReportCardUrlResponse`.

### Hooks
`useMyStudentId()`, `useMyChildren()`, `useStudentExams(studentId)`,
`useStudentExamResults(studentId, examId)`, `useReportCardUrl(instanceId)`,
`useSignedReportCardUrl(instanceId)`, `useVerifyReportCard(code)`.

### Pages
- `/assessment/results` — dispatcher
- `/assessment/results/view/:studentId` — student's list
- `/assessment/results/view/:studentId/:examId` — student's exam detail
- `/r/:code` — verify report card (public)

### Components
`ReportCardDownloadButton`, `StudentResultsHomeSection`,
`GuardianResultsHomeSection`, `StudentResultsSlotSection`.

### Backend
- `backend/app/templates/report_card.html` + `report_card.css`
- `backend/app/jobs/handlers/render_report_card.py`

## Deferred to v4.5.x or later
- Charts in PDF (trend, class comparison) — v4.5.x
- QR code in PDF (WeasyPrint can't generate QR server-side without extra
  dependency) — v4.5.x
- Batch report card ZIP download — v4.5.x
- Email report cards to guardians — Domain 8
- Verification URL custom domain — infrastructure
- Rich text for comments — plain text only
- Report card template customization per school — v4.5.x

## Downstream consumers
- Domain 8 (Communication): `assessment_events` + emit_notification hooks
  for fan-out
- Domain 10 (Analytics): `exam_snapshots.payload` (already exposed)

## A6 additions
- **D-68** — `exam.published` event consumed by Domain 8 — **resolved at
  4.5 freeze**
- **D-69** — `exam.reopened` event consumed by Domain 8 — **resolved at
  4.5 freeze**
- **D-70** — `render_report_card` job kind — internal, resolved

## Revision history
- v1.0.0 — 2026-12-02 — Part 4.5 initial freeze. Domain 4 complete.

## Revision history
- v1.0.0 — 2026-12-02 — Domain 4 complete.
- v1.1.0 — 2026-12-13 — Attendance block in report cards. Migration 0036
  adds `assessment_fetch_attendance_for_publish` and recreates
  `assessment_publish_exam` to embed per-student attendance summary in
  snapshot payloads. Report card template updated to render attendance
  when present. Resolves **D-05** in coordination with Domain 5 Part 5.3.
  No changes to any RPC signatures visible to the frontend, no schema
  changes to existing tables.