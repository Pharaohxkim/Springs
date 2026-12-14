# Domain 5 — Attendance — Part 5.3: Views, slots, home sections, Domain 4 v1.1 patch — FROZEN

**Status:** Frozen at **v1.0.0** (Part 5.3)
**Frozen on:** 2026-12-13
**Freeze authority:** Springs Connect v2 architecture

Part 5.3 closes the visual and cross-domain chapter of Domain 5. The
report card now includes attendance (`D-05` resolved). Every role gets a
home primary section and the student / stream / term detail pages get
slot contributions.

## Verified invariants

### Schema (additive)
- `attendance_get_student_daily_trail(student_id, from, to)` — RPC
- `attendance_get_my_children_attendance(term_id)` — RPC (guardians)
- `attendance_current_term_id()` — helper RPC
- No table changes

### Domain 4 v1.1 patch (migration 0036)
- `assessment_fetch_attendance_for_publish(student_id, term_id)` —
  security-definer helper that calls `attendance_get_student_summary` and
  returns null if Domain 5 is not installed or the call fails
- `assessment_publish_exam` recreated to include `attendance_summary` per
  student in the snapshot payload
- `report_card.html` renders an attendance block when
  `attendance_summary` is present and non-zero
- `report_card_attendance.css` — new styles for the attendance block
- **D-05 resolved** — report cards include present / absent / late / total /
  percentage
- Idempotent: existing snapshots without `attendance_summary` still render
  (the block is `{% if %}` guarded)
- Migration order safe: `assessment_fetch_attendance_for_publish` returns
  null if `attendance_get_student_summary` does not exist yet

### Frontend pages
- `/attendance/students/:studentId` — student detail with summary cards,
  last-21-days heatmap, monthly breakdown table
- `/attendance/children` — guardian's children list with per-child
  percentages and links to detail

### Slot contributions
| Entity | Section | Order |
|---|---|---|
| student | attendance | 170 |
| stream | attendance | 170 |
| term | attendance | 170 |

Student slot shows percentage + present / absent / late counts, links to
full page.
Stream slot shows today's register status + term average attendance.
Term slot shows register counts (submitted / in progress / reopened).

### Home primary sections
| Scope | Component |
|---|---|
| class_teacher | ClassTeacherAttendanceHomeSection |
| admin | AdminAttendanceHomeSection |
| guardian | GuardianAttendanceHomeSection |
| student | StudentAttendanceHomeSection |

All return null when the caller has no relevant data.

### Small patches
- `RegisterAuditPanel` accepts a `canRead` prop — hidden when the caller
  lacks `attendance.audit.read`
- `RegisterDetailPage` reads `useCan('attendance.audit.read')` and passes
  it to the panel

## UI decisions
- Attendance heatmap uses semantic colors: green present, red absent,
  warn late, muted no-data. Legend at bottom.
- Monthly table shows all four counts plus computed percentage.
- Home sections follow the Domain 4 pattern: compact cards, links to
  detail pages, graceful null when no data.
- Report card attendance block appears only when data exists, styled to
  match the report card's muted palette (paper / petrol / brass).

## Deferred to 5.4 or v5.x
- Snapshot publish UI (5.4)
- Calendar heatmap with full year (v5.x)
- Late timestamping (v5.x)
- Half-day tracking (v5.x)
- Excused status (v5.x)

## A6 additions
- **D-05** — attendance summary read by Domain 4 for report cards —
  **resolved at Domain 5 Part 5.3 freeze**
- **D-26** — `attendance_snapshots.payload` read by Domain 10 — resolves
  at 5.4

## Revision history
- v1.0.0 — 2026-12-13 — Part 5.3 initial freeze.