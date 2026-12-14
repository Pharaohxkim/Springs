# Domain 5 — Attendance — Part 5.2: Register entry UI — FROZEN

**Status:** Frozen at **v1.0.0** (Part 5.2)
**Frozen on:** 2026-12-13
**Freeze authority:** Springs Connect v2 architecture

Part 5.2 brings the register entry page to production quality. No database
changes — this is pure frontend polish on the foundation from 5.1.

## What this means

Class teachers now have a fast, keyboard-driven entry experience on desktop
and a card-based tap-friendly one on mobile. Admins get an audit trail panel
and a submit drawer with absentee preview. Every list row is clickable and
the action bar is contextual.

## Delivered

### Keyboard shortcuts (desktop)
- `P` — mark focused student present, advance
- `A` — mark focused student absent, advance
- `L` — mark focused student late, advance
- `↓` / `j` — navigate down
- `↑` / `k` — navigate up
- `Ctrl+S` / `⌘+S` — force save
- `?` — toggle help overlay
- `Esc` — close help / blur

Shortcuts are disabled when focus is in a text field (reason input).
Help overlay documented via `<RegisterKeyboardHelp>`.

### Mobile layout
- `<RegisterRosterMobile>` — cards per student, large tap targets on
  present/absent/late, reason input auto-expands when absent is selected
- Progress bar + action bar (sticky at top)
- Save indicator inline in header

### Save state
- `<RegisterSaveIndicator>` shows: "Saved Ns ago" / "N unsaved" /
  "Saving…" / "Save failed"
- Debounce remains 2s from last change
- Row-level dirty indicator (brass tint)
- Row-level error indicator (red tint) if save fails for that row

### Submit flow
- `<RegisterSubmitDrawer>` replaces `confirm()`
- Shows present / absent / late counts
- Lists absentees with reasons
- Disables submit if any student unmarked
- On submit success: closes drawer, toasts with absentee count

### Reopen flow
- `<RegisterReopenDialog>` (uses `<RegisterReasonDialog>`)
- Requires reason ≥10 chars with live character counter
- Submit button disabled until valid
- On success: closes dialog, toasts

### Audit panel
- `<RegisterAuditPanel>` collapsible section
- Uses `attendance_list_audit` RPC (from 5.1)
- Shows per-session: actor, timestamp, change count, submission flag,
  abbreviated change summary
- Admin only (permission gate on the RPC, UI hides for non-admins by
  relying on the RPC to error)

### Row focus ring
- Desktop roster tracks `focusedIndex` and shows a petrol focus ring
  around the status toggle group on the focused row
- `useEffect` scrolls focused row into view

### Settings flags respected
- `require_reason_for_absent` read from settings in future minor patch
- In v1.0, defaults to `false` (per Q-C)

## Explicitly deferred
- `require_reason_for_absent` server-side enforcement (currently UI-only
  optional). Resolves when `attendance_settings` read RPC ships in 5.3 or
  a v5.1.x patch.
- `auto_submit_after_days` — schema-only in v1.0
- Session-level lock (two teachers editing same register) — single marker
  per stream, so not an issue in v1.0
- Bulk "mark all absent" (only "mark all present" exists) — v5.x if requested
- Inline student info drawer (tap avatar to see profile) — v5.x

## A6 additions
None — no new channels or cross-domain contracts.

## Revision history
- v1.0.0 — 2026-12-13 — Part 5.2 initial freeze.