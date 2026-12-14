# Domain 5 — Attendance — Part 5.4: Snapshots — FROZEN

**Status:** Frozen at **v1.0.0** (Part 5.4)
**Frozen on:** 2026-12-13
**Freeze authority:** Springs Connect v2 architecture

Final part of Domain 5. Delivers term snapshot publish with versioning,
per-version detail, and single-student snapshot read.

## Verified invariants

### RPCs (5)
- `attendance_snapshot_readiness(term_id)` — per-term readiness stats
- `attendance_publish_term_snapshot(term_id)` — creates version N+1, one
  `attendance_snapshots` row per student with `payload` (monthly, reasons,
  daily trail)
- `attendance_list_snapshots(term_id)` — version summary list
- `attendance_get_snapshot_version(term_id, version)` — full per-version
  detail with students
- `attendance_get_snapshot(student_id, term_id)` — single student's latest
  snapshot with payload; scoped to admin / self / guardian / teacher

### Publish invariants
- Requires `attendance.snapshot.publish`
- Requires ≥1 submitted register in the term (guard error otherwise)
- Does NOT require all registers submitted — publishes what exists
- Version numbers strictly increase per term
- Historical snapshots never altered
- Emits `attendance.snapshot_published` on `attendance_events` with
  term_id, version_number, student_count
- Audited via `fn_permission_audit` with skipped count

### Snapshot payload
```json
{
  "term": {"id", "name", "start_date", "end_date"},
  "student": {"id", "full_name", "admission_number"},
  "stream": {"id"},
  "monthly": [{"month": "YYYY-MM", "present", "absent", "late", "total"}],
  "reasons": [{"reason", "count"}],
  "daily_trail": [{"date", "status"}]
}