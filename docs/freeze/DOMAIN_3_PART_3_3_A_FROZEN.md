# Domain 3 — Teaching — Part 3.3A: Timetable backend + admin editor — FROZEN

**Status:** Frozen at **v1.0.0** (Part 3.3A)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

Part 3.3 ships in two deliveries. This covers 3.3A: all schema, RPCs,
generation, conflict detection, publish/versioning, and the admin
template/room/editor pages. 3.3B adds role views, slots, and home sections.

## Verified invariants

### Schema
- `timetable_templates` — one default per school via partial unique index.
- `timetable_periods` — per-day (day_of_week × index), unique per template.
  Breaks marked with `is_break = true`.
- `timetable_rooms` — logical rooms with type and capacity.
- `timetable_stream_settings` — template assignment + default room.
- `timetable_versions` — immutable published versions, numbered per stream.
- `timetable_slots` — draft (version_id NULL) and published (version_id set).
  Partial unique indexes enforce one slot per (stream, day, period) in
  draft, and one per (stream, version, day, period) in published.

### Seed
Default template "Default" with 8 weekday lessons (Mon–Fri, 08:00–14:30) +
4 Saturday lessons (09:00–12:00). 55 period rows total including breaks.

### Snapshot model (Q-A)
On publish, each slot's `snapshot_teacher_profile_id`, `snapshot_subject_id`,
and `snapshot_room_name` are set. Subsequent allocation changes do not
mutate published slots. The `teaching_detect_timetable_conflicts` RPC reports
these as `stale_published_slot` warnings.

### Per-day templates (Q-B, Q-C)
One template = N days × M periods. Saturday tuition can live in the same
template; streams that don't attend Saturday simply never get Saturday
slots assigned.

### Generation (Q-E, Q-F)
`teaching_generate_draft(stream_id, strategy, seed, fill_empty_only)`
Two strategies:
- `class_teacher_clustered` — for Playgroup–Grade 3. Class teacher's
  subjects placed first, in morning periods.
- `conflict_free` — for Grade 4–9. Highest-loaded teacher allocated first.

Both strategies:
- Clear draft (unless `fill_empty_only`)
- Iterate placeable cells (non-break periods)
- Skip cells where teacher busy across streams (draft + latest published)
- Log `unfilled` when target periods couldn't all be placed

`seed` parameter influences cell iteration order for reproducibility.

### Conflict detection
`teaching_detect_timetable_conflicts(stream_id)` returns:
- **Blocking**: teacher double-book, room double-book, inactive allocation
- **Warnings**: curriculum gap, under-scheduled, over-scheduled,
  stale published slot

Publish is refused if `blocking_count > 0`.

### Publish/versioning (Q-A, Q-G)
`teaching_publish_timetable(stream_id, notes)`:
1. Refuses if no draft slots
2. Refuses if blocking conflicts exist
3. Creates `timetable_versions` row with `version_number = max + 1`
4. UPDATE slots SET version_id + snapshot_* for all draft slots

`teaching_amend_from_published(stream_id)`:
1. Deletes existing draft
2. Copies latest published version's slots as drafts (skipping inactive
   allocations)

"Publish all drafts" bulk action is deferred to v3.3.x — the landing page
shows per-stream status, admin publishes individually.

### RPC surface (~24 functions)
Templates (6), rooms (4), stream settings (1), reads (2 + helper functions),
slot writes (3), conflict detection (1), generation (1), publish (1), amend (1).

### pg_notify channel — extended
`teaching_events` gains: `timetable.draft_generated`, `timetable.published`.

## Public API (v1.0.0)

### Types
`TimetableTemplateListItem`, `TimetableTemplateDetail`, `TimetablePeriod`,
`TimetableRoom`, `TimetableSlotItem`, `TimetableStreamInfo`,
`TimetableDraftView`, `TimetableOverviewStream`, `TimetableOverviewResult`,
`TimetableConflict`, `TimetableConflictResult`, `GenerateDraftResult`,
`PublishResult`.

### Hooks
`useTimetableTemplates`, `useTimetableTemplate(id)`, `useTimetableRooms`,
`useTimetableOverview`, `useStreamTimetableDraft(id)`,
`useTimetableConflicts(id)`, plus mutations (create/update/delete for
templates, rooms, slots; generate, publish, amend).

### Pages
- `/teaching/timetable` — landing (stream list with publish status)
- `/teaching/timetable/templates` — template list
- `/teaching/timetable/templates/:id` — template editor
- `/teaching/timetable/rooms` — room list
- `/teaching/timetable/stream/:id` — stream editor (grid + tools)

### Components
`TimetableGrid`, `ConflictsPanel`, `CellEditorDrawer`, `GenerateDrawer`,
`PublishDrawer`, `TemplateFormDrawer`, `TemplatePeriodsEditor`,
`RoomFormDrawer`, `StreamSettingsDrawer`.

## UI decisions
- Full-width editor (`size="full"`) with a period-row grid (time column
  sticky on left, day columns).
- Empty cells clickable; opens `CellEditorDrawer` for allocation + room.
- Cell colors driven by subject color; conflict cells get red border;
  stale cells get amber border.
- Breaks span the row when all days share them, otherwise render per-day.
- Publish flow disabled when blocking conflicts exist; shows count in
  button state.

## Deferred to 3.3B
1. Teacher personal timetable (`/teaching/timetable/me`)
2. Admin teacher-view page (`/teaching/timetable/teacher/:id`)
3. Class teacher / student / guardian read-only stream views
4. Student + guardian home primary sections (Today's timetable per child)
5. Subject teacher + class teacher home sections upgraded to show
   timetable-derived "Today's classes"
6. Slot contributions: stream, student, staff, user
7. Substitute overlay in student/guardian/teacher views
8. Bulk "publish all drafts" action (v3.3.x)

## Open entries for downstream domains
- **D-55** — `timetable_slots` read by Domain 4/5 for exam/register timing
  — resolves at 3.3B freeze
- **D-58** — `teaching_get_teacher_timetable` helper — resolves at 3.3B
- **D-61** — `timetable.published` event on `teaching_events` — resolved at 3.3A

## Revision history
- v1.0.0 — 2026-12-02 — Part 3.3A initial freeze.