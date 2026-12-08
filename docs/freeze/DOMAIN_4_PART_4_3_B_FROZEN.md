# Domain 4 — Assessment — Part 4.3B: Mark entry UI — FROZEN

**Status:** Frozen at **v1.0.0** (Part 4.3B)
**Frozen on:** 2026-12-02
**Freeze authority:** Springs Connect v2 architecture

The biggest single UI in the app. Full mark entry experience with keyboard
navigation, mobile numeric keyboard, section entry, absent toggle, session-
based auto-save, and submit flow.

## What this means

A teacher assigned as marker can now open an entry, enter marks for all
students in their class, toggle absent, add comments, and submit for review.
The screen adapts to desktop and mobile. State transitions gate edits.

## Migration 0031

Small refinement to `assessment_save_marks_batch`: accepts null marks and
stores them as partial state (total_marks = NULL, is_active = true). Client
can persist cleared cells and partial section entries without validation
errors.

## Verified invariants

### Data flow
- Entry page loads via `assessment_get_entry_data(exam_id, stream_id, subject_id)`
- Sibling subjects loaded via `assessment_list_entries(exam_id)` filtered to
  the same (exam, stream) — subject switcher chips
- Auto-save calls `assessment_save_marks_batch` with the batch of dirty rows,
  debounced 2s from last change
- Submit calls `assessment_submit_subject` after full roster completeness

### Save behavior
- Debounce 2s from last dirty change
- Manual save via Ctrl+S / Cmd+S or "Save N changes" button
- Each save supplies a `session_id` (UUID per page mount) — server batches
  into one `exam_audit_batches` row per session
- Response `updated_marks` array updates the local grid with server-computed
  grade/points/total values
- Rejected rows (out-of-range, invalid section, etc.) shown inline with an
  error icon and preserved in dirty state for retry after correction

### Absence
- Absent toggle per row (button "A")
- Toggling sets `is_absent = true`, clears marks
- Row rendered dimmed; inputs disabled
- Unmarking restores editable state

### Section subjects
- If `subject.has_sections`, one input per section + total computed column
- Section max enforced at cell (input capped) and server-side
- Total displayed from local sum; server recomputes on save

### Keyboard navigation (desktop)
| Key | Action |
|---|---|
| Tab / Shift+Tab | Next / previous cell in flat order |
| Enter / ↓ | Next row, same column |
| Shift+Enter / ↑ | Previous row |
| ← / → | Between columns (only at edge of input) |
| Esc | Blur current cell |
| Ctrl+Enter / ⌘+Enter | Force save + advance |
| Ctrl+S / ⌘+S | Force save |
| / | Focus search (via top bar) |
| ? | Toggle help overlay |

### Mobile
- Card per student, large numeric input (`inputMode="numeric"`)
- Section inputs stacked per card when applicable
- "Absent" toggle button per card
- Comment textarea per card when comments enabled
- Progress panel sticky at bottom of the aside
- Submit button requires online

### Window state
- Editable only when `exam.status = 'entry_open'` OR `status = 'returned'` and
  exam not published/cancelled
- Non-editable states render banner explaining why + read-only grid
- `returned` state renders prominent reason banner above grid

### Offline behavior
- Save mutation retries on network failure
- Offline banner shown when `navigator.onLine = false`
- Submit disabled while offline (matches A3 `critical` classification)
- Foundation's `useOfflineMutation` integration is a follow-up micro-patch;
  the current implementation uses `useMutation` with manual retry and
  preserves dirty state across failures

### Home primary section
`AssessmentEntriesHomeSection` registered under `subject_teacher` and
`class_teacher` scopes. Shows:
- Needs attention count (editable or returned entries)
- Submitted count
- Top 3 pending entries with quick links
- Falls back to null if user has no entries (e.g., non-teacher)

## Public API (v1.0.0)

### Types
`EntryDashboardItem`, `EntryStudentMark`, `EntryStats`, `EntrySectionConfig`,
`EntryData`, `SaveMarksResponse`, `SaveMarksPayloadRow`, `SubmitResponse`.

### Hooks
`useEntryDashboard(examId)`, `useEntryData(examId, streamId, subjectId)`,
`useSaveMarksBatch()`, `useSubmitSubject()`, `useEntrySessionId()`,
`useOnlineStatus()`.

### Pages
- `/assessment/entry` — dashboard (grouped by grade + stream)
- `/assessment/entry/:examId/:streamId/:subjectId` — entry page

### Components (in-domain)
`MarkEntryGrid` (desktop), `MarkEntryGridMobile`, `ProgressPanel`,
`WindowBanner`, `ReturnReasonBanner`, `SubjectChips`,
`SubmitConfirmDrawer`, `KeyboardHelp`.

## Deferred to subsequent parts
- Review actions (approve / return / waive) — Part 4.4
- Publish flow with typed confirmation — Part 4.4
- Reopen flow — Part 4.4
- Version history — Part 4.4
- Report cards, snapshots, student/guardian result views — Part 4.5
- Cross-session audit trail viewer (admin) — Part 4.4/4.5
- Foundation `useOfflineMutation` integration (queued writes) — micro-patch
  after 4.5 if the foundation API differs from the current assumption

## Downstream consumers
- Part 4.4 (review): reads `exam_subject_status` for the review queue
- Part 4.5 (report cards): reads `marks` for snapshot building

## A6 additions
None — all events flow through `assessment_events` (`exam.subject_submitted`).

## Revision history
- v1.0.0 — 2026-12-02 — Part 4.3B initial freeze.