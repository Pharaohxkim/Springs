# Domain 5 — Attendance — Part 5.1: Foundation — FROZEN

**Status:** Frozen at **v1.0.0** (Part 5.1)
**Frozen on:** 2026-12-13
**Freeze authority:** Springs Connect v2 architecture

Part 5.1 delivers the attendance schema, all 10 RPCs, verify, fixture,
and a functional-but-basic admin dashboard + register detail page. The
polished entry UI (keyboard, mobile, bulk actions, reason modals, session
indicators) lands in Part 5.2.

## Verified invariants

### Schema (5 tables)
- `attendance_registers` — one per (stream, date); states in_progress /
  submitted / reopened; guards via `academic_is_school_day`
- `attendance_marks` — one per (register, student); statuses present /
  absent / late; reason optional; free-text
- `attendance_snapshots` — frozen per (term, student, version); payload
  jsonb; percentage numeric
- `attendance_audit_batches` — session-level batching per register
- `attendance_settings` — singleton (allow_retroactive_days=7,
  require_reason_for_absent=false, auto_submit_after_days=null)

### Permissions
No new permissions. Bursar grant for `attendance.aggregate.read` added.
Existing permissions from migration 0004 already cover all roles.

### Helper functions
- `attendance_is_exam_week(date)` — **resolves D-04**
- `attendance_roster_for_date(stream_id, date)` — dynamic roster
- `attendance_can_edit_stream(stream_id)` — class teacher / admin
- `attendance_can_read_stream(stream_id)` — + subject teacher of stream

### RPCs (10)
- `attendance_list_registers` — scoped to caller's streams for non-admin
- `attendance_get_register` — full detail with roster, marks, context
- `attendance_get_my_today` — class teacher's own streams
- `attendance_open_register` — idempotent; guards school day, retroactive
  window, term open
- `attendance_save_marks_batch` — batch upsert, per-row validation
- `attendance_submit_register` — requires all roster marked
- `attendance_reopen_register` — reason ≥ 10 chars
- `attendance_get_student_summary` — aggregates from submitted registers
  only; **exposes for D-05**
- `attendance_get_stream_summary` — per-student aggregates for stream
- `attendance_list_audit` — audit batches for register

### pg_notify channel
`attendance_events` — `attendance.register_opened`, `.register_submitted`
(payload includes absentees), `.register_reopened`.

### UI (functional v1)
- `/attendance` — dashboard with class-teacher Today panel + admin list
  with filters
- `/attendance/register/:streamId/:date` — mark buttons per student
  (P/A/L), auto-save 2s debounce, mark-all-present bulk action,
  submit confirmation, reopen via window.prompt

## What ships in 5.2
- Keyboard navigation (P/A/L shortcuts, arrow keys)
- Mobile card layout
- Session auto-save indicators
- Reason modal (replaces window.prompt)
- Submit drawer with absentees preview
- Audit visibility panel for admins
- Missing: nothing critical, just UX polish

## What ships in 5.3
- Student / guardian / admin view pages
- All slot contributions
- All home primary sections
- Domain 4 v1.1 patch (report card attendance block, resolves D-05)

## What ships in 5.4
- Snapshot publish RPCs
- Snapshot list/view pages
- `attendance_publish_term_snapshot`

## Deferred items
- Per-period attendance — v5.x
- Per-exam attendance — v5.x (supersedes D-08 v1.0 intent)
- Half-day tracking — v5.x
- Late timestamping — v5.x
- Excused status — v5.x
- Attendance appeals — v5.x
- Auto-submit — schema supports; disabled in v1.0

## A6 additions
- **D-71** — `attendance_events` pg_notify channel — 8/10 → 5 (resolves at 5.1)
- **D-74** — Per-exam invigilator attendance deferred to v5.x — resolves at 5.1

## Open entries for downstream domains
- **D-04** — `is_exam_period` helper — **resolved at 5.1**
- **D-05** — attendance summary read for Domain 4 — resolves at 5.3 (with D-4 patch)
- **D-26** — snapshot payload read by Domain 10 — resolves at 5.4
- **D-08** — per-exam attendance — deferred, marked resolved-out

## Revision history
- v1.0.0 — 2026-12-13 — Part 5.1 initial freeze.