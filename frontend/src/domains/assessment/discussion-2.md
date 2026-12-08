# Discussion 2 — UI surfaces, per-role pages, entry page, report card brief

Two confirmations first:

**Q-A resolved — sections can total anything.** Configuration allows `Exam 100 (P1 50 + P2 50)` OR `Exam 160 (P1 80 + P2 80)` OR `Exam 80 (single)`. When any subject's configured total ≠ 100, admin sees a warning at setup: *"This subject totals 160 marks. Marks will be normalized to a percentage out of 100% for grading and reporting."* No blocking. `percentage = total_marks / total_max_marks * 100`. Grade computed from percentage. Section maxes no longer need to sum to 100.

**Q-B confirmed — per-student, per-exam comments from two authors.** But the Maai-Mahiu card reveals a third layer that neither of us named earlier: **per-subject-teacher comments**, one per (exam × student × subject). Those show up in the Maai-Mahiu "COMMENT" column. This change is significant for the report card brief below.

---

## 1. The report card as north star

Every decision below is subordinate to what the report card (Maai-Mahiu) requires. Here's what the reference card shows and where each piece comes from in Domain 4:

| Card element | Source | Part |
|---|---|---|
| School header, logo, motto | Domain 0 `school_profile`, Domain 11 (motif) | Template |
| Student photo, name, adm no, form, KCPE | Domain 2 + `report_card_instances` | 4.5 |
| Subject Performance chart (student vs class mean across subjects) | Computed from `marks` per subject | 4.5 |
| Mean Grade, Total Marks, Total Points | Aggregated from `marks` (grade + points columns) | 4.5 |
| Stream Position (e.g., 5/47) | Rank within student's stream | 4.5 |
| Overall Position (e.g., 42/259) | **Rank within all streams of that grade** — new requirement | 4.5 |
| Subject table: Marks, Dev., Grade, Rank, Comment, Teacher | Per (student × subject) | 4.5 |
| Rank column (e.g., 9/47) | Per-subject rank within stream | 4.5 |
| Dev. column (+/-) | Student mark − class mean for that subject | 4.5 |
| Trend arrows on marks | Delta vs previous exam for the same student | 4.5 |
| Overall Performance chart (KCPE baseline + every past exam) | All published exams for the student | 4.5 |
| Class Teacher remark | `exam_comments.class_teacher_comment` | 4.4 |
| Principal remark | `exam_comments.principal_comment` | 4.4 |
| Subject teacher comment | `marks.subject_comment` (new column) | 4.3 |
| Closing / Opening dates | Domain 1 term dates + `assessment_settings` or term | 4.5 |
| QR + verification code | `report_card_instances` | 4.5 |
| Signature line + stamp area | Rendered over the PDF | 4.5 |

**Three surprises for the data model** discovered from this card:

- **`marks.subject_comment`** — new column on `marks` (text, nullable). Each subject teacher writes one per student. Not required, but `comments_provided` readiness check will warn if missing on >20% of marks in a class.
- **Cross-grade overall position** — `exam_snapshots.payload.class_stats` needs per-student `grade_position`, computed across all streams of the same grade at publish time. `stream_position` alone isn't enough.
- **Trend arrows** — needs the previous exam's mark for the same student+subject. `marks` alone doesn't carry it; the snapshot aggregation computes it.

These additions I'll fold into migration `0028` when we ship Part 4.1. Small additions, no structural change.

---

## 2. Per-role page inventory

### super_admin and principal

**Home primary section:** Assessment Admin Overview.

**Routes accessible:**

| Route | What they see |
|---|---|
| `/assessment` | Landing dashboard: current exam name, days until entry, submission progress bar, review queue count, publish button state |
| `/assessment/exams` | Full list of exams across all terms/years. Filters: year, term, type, status. Actions: view, deactivate (with confirmation), reactivate |
| `/assessment/exams/:id` | Exam detail: dates, status timeline, allocation summary, readiness checks, publish progress |
| `/assessment/exams/:id/timeline` | Edit dates, override window state, manual open/close |
| `/assessment/exams/:id/allocations` | Assign markers to classes, reviewers to classes. Shows coverage (X of Y assigned), dual-assignment warning |
| `/assessment/exams/:id/readiness` | Live readiness check panel with jump-to-fix links |
| `/assessment/exams/:id/publish` | Publish confirmation flow (see §6) |
| `/assessment/exams/:id/versions` | History of published versions, view any snapshot, re-publish if reopened |
| `/assessment/grade-scales` | List of grade scales |
| `/assessment/grade-scales/:id` | Edit scale bands, set as default |
| `/assessment/entry` | If they have an allocation (unusual) → their entry. Otherwise a "you have no assigned classes" state |
| `/assessment/entry/:exam/:stream/:subject` | Full entry page if assigned |
| `/assessment/review` | Full review queue (also open to principal) |
| `/assessment/review/:exam/:stream/:subject` | Full review detail |
| `/assessment/my-classes` | Admin-only: list of every class's current exam status |
| `/assessment/report-cards/:exam_id` | Generate + view PDFs for all students in the exam, per class or all-at-once |
| `/assessment/results` | Global results view — every published exam's aggregate stats |

**What they *see* that deputies don't:** publish button enabled, reopen window button, grade scale editor, deactivate/reactivate controls.

### deputy

**Home primary section:** Assessment Admin Overview (same component, permission-filtered).

**Routes accessible:** All admin routes **except**:
- Publish button disabled (no `assessment.exam.publish`)
- Reopen window button disabled (no `assessment.exam.reopen_window`)
- Grade scale editor disabled (no `assessment.grade_scale.manage`)
- Deactivate/reactivate disabled (no `assessment.exam.deactivate`)

**Deputy's unique write:** Review marks. `assessment.exam.review_marks` is theirs. They are the primary reviewer.

**Deputy's empty states:** Every disabled button shows a tooltip "Requires principal permission."

### class_teacher

**Home primary section:** "Assessment" — for each class they're class teacher of, the current exam status, submission state, their comment-writing progress.

**Routes accessible:**

| Route | What they see |
|---|---|
| `/assessment` | Redirects to their entry list |
| `/assessment/entry` | List of subjects they can enter marks for, across the current exam. Grouped by class. Each row: subject, class, status badge, "Enter marks" or "View submitted" |
| `/assessment/entry/:exam/:stream/:subject` | Full entry page (window-gated) |
| `/assessment/my-classes` | For each class they're class teacher of: student list, current exam status, per-student subject performance (post-submission), export buttons |
| `/assessment/my-classes/:stream_id/:exam_id` | Detail view for one class's results, with export and comment writing |
| `/assessment/review` | **NOT accessible** (no `review_marks`) |
| `/assessment/report-cards/:exam_id` | If the exam is published, they can view/download report cards for their class |
| `/assessment/results` | NOT accessible |

**What they see on the entry page:** Scoped to their assigned subjects only. They can enter marks as the assigned marker (per `exam_streams.marker_profile_id`) OR as a subject teacher of a subject in their class (if `teaching_allocations` grants it) — more on this in §5.

**Class teacher's "my classes" page (post-submission):** Full read + export of every record in their class after all marks are submitted. Export options: marklist CSV, marklist XLSX (with optional columns: ranks, section breakdown, means, deviations), per-student report cards. **Confirmed from your instruction: "once all marks have been submitted, the class teacher has complete access to all the records."**

### subject_teacher

**Home primary section:** "Assessment" — for each subject in each class they teach, entry state.

**Routes accessible:**

| Route | What they see |
|---|---|
| `/assessment/entry` | List of their assigned entries |
| `/assessment/entry/:exam/:stream/:subject` | Full entry page |
| `/assessment/my-classes` | **NOT accessible** (no `assessment.exam.review_marks`; also, they don't have class-teacher rights) |
| `/assessment/report-cards/:exam_id` | If published, view report cards for students in their classes |
| `/assessment/results` | NOT accessible |

### student

**Home primary section:** "My results" — if any published exam exists, latest one summarized (mean grade, per-subject chips). If none, empty state "Results appear here once your teachers publish them."

**Routes accessible:**

| Route | What they see |
|---|---|
| `/assessment/results` | List of published exams they took. Click any → per-subject breakdown |
| `/assessment/results/:exam_id` | Full result: subject table, mean grade, position, chart, download report card PDF |

**What they *don't* see:** Any classmate's marks, any class average comparisons (unless we add later), teacher names for their marks (subject names + grades only, no teacher identity).

### guardian

**Home primary section:** "My children's results" — for each child, latest published exam summarized.

**Routes accessible:** Same as student but for each linked child. Per-child selector at top.

### bursar

**Assessment access:** `assessment.exam.read` + `assessment.report_card.read` only.

**Routes accessible:**

| Route | What they see |
|---|---|
| `/assessment/results` (read-only summary) | Per-student total marks, mean grade — for fee context |

**No primary home section.** Bursar's home stays focused on People + Finance (when Domain 7 lands). The `assessment.exam.read` grant lets them drill into a student's published results if needed from People detail.

### staff

**No assessment access at all.** Staff has `exam.read` per the Discussion 1 bundle — but in v1 that's only used to display the "exam week" indicator on calendar views (Domain 1's calendar will read `assessment_events`). No dedicated pages.

---

## 3. The per-permission fragment pattern

You called this out precisely: **when a permission is removed, the fragment disappears**. Here's the fragment inventory for Assessment, each gated by one permission.

### Fragments (each `<Can>`-wrapped at the call site)

| Fragment | Permission gate | Renders |
|---|---|---|
| `ExamStatusPill` | `assessment.exam.read` | Status chip (Draft / Scheduled / Entry open / etc.) |
| `WindowStateBanner` | `assessment.exam.read` | Banner above grid: window state + countdown or message |
| `MarkEntryGrid` | `assessment.exam.enter_marks` | The main grid |
| `MarkEntryCell` | `assessment.exam.enter_marks` + window state = `entry_open` | Individual mark input (editable) or text (read-only) |
| `MarkEntryCellReadOnly` | `assessment.exam.read` + window state ≠ `entry_open` | Read-only mark display |
| `SectionMarkEntry` | `assessment.exam.enter_marks` + `exam_subjects.has_sections` | Per-section inputs |
| `AbsentToggle` | `assessment.exam.enter_marks` | Checkbox / button to mark student absent |
| `SubmitButton` | `assessment.exam.submit_marks` + window state = `entry_open` | Submit for review button |
| `ReturnReasonBanner` | `assessment.exam.read` + status = `returned` | Shows reviewer's reason for return |
| `ReviewActionBar` | `assessment.exam.review_marks` | Approve / Return / Waive buttons |
| `ReviewDecisionDrawer` | `assessment.exam.review_marks` | Drawer for approve/return/waive with reason |
| `PublishButton` | `assessment.exam.publish` | Publish exam action |
| `ReopenButton` | `assessment.exam.reopen_window` + exam.status = `published` | Reopen window action |
| `TimelineEditor` | `assessment.exam.schedule` | Date pickers |
| `MarkerAssignmentRow` | `assessment.exam.assign_markers` | Per-class marker picker |
| `ReviewerAssignmentRow` | `assessment.exam.assign_reviewers` | Per-class reviewer picker |
| `GradeScaleEditor` | `assessment.grade_scale.manage` | Band editor |
| `GradeScalePicker` | `assessment.exam.read` | Dropdown (for display context) |
| `DeactivateExamButton` | `assessment.exam.deactivate` | Deactivate button |
| `CommentEditor` | `assessment.exam.comment.write` | Class teacher comment input |
| `PrincipalCommentEditor` | `assessment.exam.comment.principal` | Principal comment input |
| `SubjectCommentEditor` | `assessment.exam.enter_marks` | Per-subject comment editor (only visible to the subject's assigned teacher) |
| `AuditTrailViewer` | `assessment.exam.audit.read` | Audit log panel |
| `ExportMarklistButton` | `assessment.exam.export` | Export options dropdown |
| `ReportCardBatchGenerate` | `assessment.report_card.generate` | Batch PDF generation trigger |
| `ReportCardDownloadButton` | `assessment.report_card.read` | Download PDF |
| `SnapshotExportButton` | `assessment.snapshot.read` | Export raw snapshot JSON |

### The page composition rule

Every page imports every fragment it needs. The page itself contains **no permission checks** — only `<Can>`-wrapped fragments do. Example entry page composition:

```tsx
<EntryPageShell exam stream subject>          {/* assessment.exam.read */}
  <WindowStateBanner />                        {/* assessment.exam.read */}
  {returnReason && <ReturnReasonBanner />}     {/* assessment.exam.read + status=returned */}
  <SubjectSelector />                          {/* assessment.exam.read */}
  <MarkEntryGrid>                              {/* assessment.exam.enter_marks */}
    <MarkEntryCell />                          {/* individual cells */}
    <SubjectCommentEditor />                   {/* per-cell comment */}
  </MarkEntryGrid>
  <EntryStats />                               {/* assessment.exam.read */}
  <SubmitButton />                             {/* assessment.exam.submit_marks */}
  <ExportMarklistButton />                     {/* assessment.exam.export */}
  <AuditTrailViewer />                         {/* assessment.exam.audit.read — hidden by default */}
</EntryPageShell>
```

Remove `assessment.exam.enter_marks` → the grid becomes read-only (MarkEntryGrid falls back to MarkEntryCellReadOnly). Remove `assessment.exam.submit_marks` → SubmitButton vanishes. Remove `assessment.exam.audit.read` → AuditTrailViewer vanishes. Nothing else breaks.

**This is the discipline.** Pages are compositions, permissions are the gate, each fragment has one permission. Zero conditional logic scattered around.

---

## 4. Entry page — the flagship (detailed)

40% of Assessment's value. Its UX determines whether teachers will actually use the system or keep their Excel sheet open next to it.

### 4.1 Rendering by window state

The entry page is used by **principals, deputies, class teachers, and subject teachers**. Whatever they see depends on `exam.status` + `exam_subject_status.status`.

| Exam status | Entry page renders |
|---|---|
| `draft` or `scheduled` | **Window-closed preview.** "Entry opens on [date]" with countdown. If last session's drafts exist (unlikely in `draft`), show them read-only. |
| `entry_open` | **Full entry UI** |
| `entry_closed` | **Read-only summary.** "Entry closed on [date]. Awaiting review." Grid read-only. |
| `review_in_progress` | Same read-only summary. If returned with reason, that overrides and shows the return banner + entry is re-enabled for the returning class-subject. |
| `published` | **Read-only summary** + "Published on [date]" + link to report card + "Amend" button if caller has `reopen_window` |

The **subject-specific state** overrides the exam state when the exam is `entry_open` but a specific subject has been `returned`. So if the whole exam is `review_in_progress` but Grade 5·A Math was `returned`, opening Grade 5·A Math shows the full entry UI + return reason banner, while opening Grade 5·A English (which is `reviewed`) shows the read-only view.

### 4.2 Layout — desktop

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ TopBar                                                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│ Home / Assessment / Entry / Term 1 Opener / Grade 5 · A / Mathematics        │
│                                                                              │
│ Term 1 Opener 2026                            [Subject picker dropdown ▾]   │
│ Grade 5 · A · Mathematics                           Entry closes in 2d 4h    │
│                                                                              │
│ [← Grade 5 · A English]                    [Grade 5 · A Science →]           │
├───────────────────────────────────┬─────────────────────────────────────────┤
│                                   │  Progress                               │
│  33 / 40 entered · 4 absent       │  ████████░░ 82%                         │
│  Mean 62.4 · High 92 · Low 31     │                                         │
│                                   │  Submitted: —                           │
│  ┌─────────────────────────────┐  │                                         │
│  │ #    Name            Mark   │  │  [Submit for review]  (disabled)        │
│  │ ──── ─────────────── ────── │  │   Enter all 40 or mark absent first     │
│  │ 001  Amara Njoroge   72     │  │                                         │
│  │ 002  Brian Omondi    68     │  │  ─────────────────────────              │
│  │ 003  Cynthia W.      [A]    │  │  Export                                 │
│  │ 004  David Mwangi    91     │  │  [▾ Marklist] [▾ Snapshot]              │
│  │ ...                          │  │                                         │
│  │ 039  Zara Otieno     54     │  │  ─────────────────────────              │
│  │ 040  Test Student    __     │  │  Comment (per subject, per student)     │
│  │                              │  │  Fill in as you mark, or leave blank    │
│  └─────────────────────────────┘  │                                         │
│                                   │  Audit trail (admin only, collapsible)  │
│  [Save draft (auto every 2s)]     │  ▸ Show audit trail                     │
└───────────────────────────────────┴─────────────────────────────────────────┘
```

**Left column (~70% width):**

- **Progress bar** at top: entered / total, absent count, mean, high, low, updated every 2s.
- **Grid.** Columns: **#**, **Admission**, **Name**, **Mark**, **Comment** (collapsible — default off to keep grid narrow; toggle in the toolbar). If the subject has sections: **Mark 1**, **Mark 2**, **Total** (auto-computed) columns.
- **Absent toggle** — an "A" button on the left of each row. Click → clears the mark input (or confirms if mark exists: "Clear 72 and mark absent?").
- **Comment column** — an inline text editor per row, opens a small popover on click. Saves on blur. Visible only when "Comments" toggle is on in the toolbar (default off, since most teachers write comments after marks).
- **Keyboard hints** row at bottom of grid.

**Right column (~30% width, sticky):**

- **Progress panel**: the big submit button, entry count.
- **Export panel**: marklist and snapshot exports.
- **Comment panel** (top half if "Comments" mode is on): inline editor for the currently focused row's comment.
- **Audit trail** (collapsed by default): expandable panel showing recent changes if user has `assessment.exam.audit.read`.

**Top bar:**

- **Breadcrumbs** and current subject name.
- **Subject picker dropdown** — shows all subjects assigned to this class for this exam, each with a status badge. Current one highlighted. Switching triggers a session-save.
- **Window countdown** — "Entry closes in 2d 4h" (red if <24h, warn if <48h).
- **Prev/Next subject nav** — quick jump between subjects within the class.

### 4.3 Keyboard navigation (desktop)

This is where speed lives. Without keyboard nav, teachers type nothing. With it, they enter a 40-student class in under a minute.

| Key | Action |
|---|---|
| **Tab** | Move to next cell (skips read-only cells). From last cell → first cell of next column (if comment columns visible) or loops to top |
| **Shift+Tab** | Previous cell |
| **Enter** | Advance down one row in the same column. At last row → stay (or submit if all filled) |
| **Shift+Enter** | Advance up one row |
| **↑ / ↓** | Same as Enter / Shift+Enter but no auto-save trigger |
| **Ctrl+Enter / ⌘+Enter** | Force save + advance |
| **/** | Focus the "Jump to student" search box |
| **Esc** | Exit current cell (blur) |
| **A** (when a row is focused, not editing a cell) | Toggle absent for that row |
| **Space** (when a row is focused) | Open the comment editor for that row |
| **Ctrl+S / ⌘+S** | Force save |
| **F1** or **?** | Show the shortcut help overlay |

**Cell focus state:** The current cell has a petrol outline. When the value changes and is committed (Enter, Tab, blur), the cell briefly flashes petrol-tinted (100ms).

**Input sanitization:** Numeric only. `inputMode="numeric"`, `pattern="[0-9]*"`. If a teacher types "abc" — nothing enters. If they type "72a" — "72" is captured, "a" rejected silently with a brief shake animation. **Paste from Excel works** — paste a column of numbers, cells fill top-down from the current row. If paste exceeds rows, extra values are ignored with an inline warning.

**Auto-save:** on blur if the value changed, debounced 2s. State indicator top-right shows "Saved 3s ago" or "Unsaved changes…" with a save icon when dirty. A network blip during save shows "Retrying…" in amber but never blocks typing. Offline saves are queued (elevated sensitivity per A3 — see §4.7).

### 4.4 Keyboard navigation (mobile)

Mobile is different — no keyboard shortcuts, big tappable rows.

**Layout:**

```
┌─────────────────────────────────────┐
│ ← Term 1 Opener    Grade 5 · A      │
│   Mathematics · entry closes in 2d  │
├─────────────────────────────────────┤
│ [English] [Science] [Math*] [Kisw]  │  ← subject chips, scrollable
├─────────────────────────────────────┤
│                                     │
│  ┌───────────────────────────────┐  │
│  │ 001 · Amara Njoroge           │  │
│  │ ┌───────────────────────────┐ │  │
│  │ │          72              │ │  │  ← big, numeric keyboard
│  │ └───────────────────────────┘ │  │
│  │ [Add comment] [Mark absent]   │  │
│  └───────────────────────────────┘  │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ 002 · Brian Omondi            │  │
│  │ ┌───────────────────────────┐ │  │
│  │ │          68              │ │  │
│  │ └───────────────────────────┘ │  │
│  │ [Add comment] [Mark absent]   │  │
│  └───────────────────────────────┘  │
│                                     │
│  ...                                │
├─────────────────────────────────────┤
│ 33/40 · 82% entered                 │
│ [Submit for review]                 │
└─────────────────────────────────────┘
```

**Numeric keyboard:** each mark input sets `inputMode="numeric"` and `pattern="[0-9]*"` so phones show only the number pad (no letters, no symbols). For fractional marks (unlikely but possible with sections scored 0.5), use `inputMode="decimal"`. Since mark are integers by default, use integer.

**Row interactions:**

- Tap a mark field → numeric keyboard rises.
- Enter on numeric keyboard → keyboard stays open, moves focus to next row's field (some Android keyboards support this; iOS doesn't reliably — fallback: `blur` saves, tap next field manually).
- Long-press a field → clear value.
- Tap "Add comment" → full-width popover over the screen for a comment input.
- Tap "Mark absent" → confirmation chip, marks row absent, hides mark input.

**Sticky bottom bar:** progress + submit, always visible.

**Scroll:** student list is a normal vertical scroll. No virtualization needed for typical class sizes (30-45). If a school ever runs 200-student classes, we add virtualization — deferred.

### 4.5 Sections (split-subject entry)

If the subject has sections (e.g., English Paper 1 (50) + Paper 2 (50)), the grid expands.

**Desktop grid becomes:**

```
│ #    Name            P1 (50)  P2 (50)  Total   │
│ ──── ─────────────── ──────── ──────── ─────── │
│ 001  Amara Njoroge   40       32       72      │
│ 002  Brian Omondi    35       [38     ] 73*    │
```

- Section columns are editable.
- Total column is read-only, auto-computed as sections sum.
- Warning icon if total exceeds configured max (impossible if we validate at cell level: each section input capped at its section max).
- If the sum-of-sections differs from previous submission (reopened exam), the total shows old → new with a strikethrough: "~~72~~ 75".

**Mobile becomes:**

```
│ 001 · Amara Njoroge                   │
│   Paper 1 (50) │ Paper 2 (50)         │
│   [  40  ]     │ [  32  ]            │
│   Total: 72 / 100                     │
```

**Percentage normalization:** if the subject totals ≠ 100, the entry page shows a permanent warning pill above the grid: *"This subject totals 160 marks. Marks are normalized to 100% for grading."* This is informational, not blocking.

**Comments with sections:** same as non-section subjects — one comment per student per subject.

### 4.6 Absent handling

**Absent toggle:** an "A" icon button per row (desktop) / "Mark absent" link per card (mobile).

When clicked:
- If mark input has a value: confirmation dialog "Clear 72 and mark absent?"
- Confirmation → mark input cleared, row visually dimmed, "Absent" badge appears
- Un-click → mark input becomes editable, "Absent" badge disappears

**How absence is stored:** `marks.raw_marks = NULL` and `marks.is_active = false`. Alternatively `marks.absent = true`. Choose: use `is_active = false` per Discussion 1. `total_marks = NULL`. Student excluded from mean. Report card shows "—" or "ABS".

**Readiness check behavior:** `no_zero_marks_unexplained` warning checks that any mark of 0 either has an explicit `0` entered by the teacher OR is absent. Marks left as NULL/empty are flagged as "not yet entered."

### 4.7 Offline posture (per A3, `elevated`)

- Entry saves are queued offline.
- Each keystroke doesn't fire a network call — the debounced 2s save bundles into one mutation.
- Offline: banner "You're offline. Marks will sync when you reconnect."
- If network drops mid-session: banner appears, subsequent saves queue.
- On reconnect: queued mutations replay in order.
- If a queued mutation conflicts (mark changed by another user): conflict resolution — last-write-wins per field but a conflict row is created in `exam_audit_batches` with `conflict: true`. The reviewer sees an amber badge on that mark.
- **Submission** is a `critical` action (per A3) — cannot be queued. Requires online. If offline, submit button shows "Connect to submit" and disables. Rationale: submission changes workflow state that affects the reviewer; can't be deferred.

### 4.8 What each user sees when they land here

**Assigned marker (primary flow):**
- "Enter marks" is their entry point.
- Left panel shows all their assigned (exam × class × subject) with status.
- Click any → entry page for that (class × subject).
- Once submitted, they can't re-edit unless returned.

**Admin/principal:**
- Can enter any subject in any class they're permitted for.
- Their "my entries" list is empty by default (they're not usually markers), but they can access any entry via the exam detail page or `/assessment/my-classes`.

**Deputy (who also happens to be a subject teacher, e.g.):**
- Sees their own entries in the list.
- Can review others' submissions.

**Subject teacher who is NOT the assigned marker for that class-subject:**
- **Cannot enter marks.** They can view marks if `assessment.exam.read` grants it, but the grid is read-only. Marker assignment is the gate.

Wait — this contradicts your earlier input. Let me re-read: *"during the exam set up, the admin/principal assigns classes to teachers — this is to any teacher with the role subject teacher or class teacher. each teacher can only be assigned to one class."*

So the marker is assigned per (exam, class) — one marker per class, responsible for entering all subjects in that class. **Not one per subject.**

Re-reading: "each teacher can only be assigned to one class and when there is a deficiency of teachers, we can then allow dual assignment where a teacher now handles marks for two classes."

So it's **one teacher per class** enters all subjects. That changes the workflow — the marker is responsible for all 8+ subjects of their class. That's more work per teacher, but matches many schools' practice (class teacher enters all marks, or a designated "marker teacher" does).

Hmm. Let me re-read more carefully: *"the admin/principal assigns classes to teachers"* — yes, classes assigned to teachers. *"each teacher can only be assigned to one class"* — yes, one class per teacher. *"dual assignment... a teacher handles marks for two classes"* — yes, up to 2 classes when deficient.

So: **one marker teacher per class**, enters all subjects for that class. This is what Discussion 1's `exam_streams.marker_profile_id` represents. Good — the schema is correct. But the workflow means:

- Marker = per (exam × stream). One teacher per class.
- Marker enters marks for ALL subjects in that class (multiple subjects).
- Marker can also be a subject teacher of other classes (entering marks there too, if assigned as marker of that class).
- The marker's entry list shows all subjects for their one class.
- A subject teacher who is NOT a class marker cannot enter marks for that class, even if they teach the subject. Only the assigned marker can enter.

This is different from what I drafted in §4.2 — I had one marker per subject. Let me correct: **one marker per class, entering all subjects**. The entry page is per (class × subject) — but the marker navigates between their subjects via the subject picker.

Actually wait — one more subtlety. If teacher X is class teacher of Grade 5·A and a subject teacher of Math for Grade 5·A, Grade 5·B, Grade 6·A, and admin assigns them as marker for Grade 5·A only... then:

- They enter ALL subjects for Grade 5·A (as marker)
- They do NOT enter any subject for Grade 5·B or Grade 6·A (not marker)

If admin assigns them as marker for Grade 5·A AND Grade 5·B (dual assignment when deficient), they enter all subjects for both.

This is a clean model. The entry page is per (class × subject), but the marker picks subjects from their class's subject list.

**Bursar, staff** — no entry access.

### 4.9 What state they see at each workflow phase

Same (class × subject) can be in these states. Each maps to a UI mode:

| (class × subject) status | Entry page mode | Submit button | Visible to marker? |
|---|---|---|---|
| `pending` | Full entry UI | Disabled until all entered | Yes |
| `in_progress` | Full entry UI | Enabled if all entered | Yes |
| `submitted` | Read-only with "Awaiting review" banner | Hidden | Yes |
| `returned` | Full entry UI + return reason banner | Enabled | Yes |
| `reviewed` | Read-only "Approved, awaiting publish" | Hidden | Yes |
| `published` | Read-only with version badge | Hidden | Yes |

The mode is derived from status at page load — one lookup, one branch.

---

## 5. Review page — deputy and principal

Review is where the quality gate lives. Minimal interaction, but high stakes.

### 5.1 Review queue — `/assessment/review`

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Review — Term 1 Opener 2026                                                  │
│                                                                              │
│ Filters: [Grade ▾] [Class ▾] [Subject ▾] [Status: Submitted ▾]              │
│                                                                              │
│ ┌──────────────────────────────────────────────────────────────────────┐    │
│ │ Grade 5 · A                                    12 of 12 submitted    │    │
│ │ ────────────────                                                     │    │
│ │   Mathematics    submitted by Mary Wanjiku   2h ago   [Review →]     │    │
│ │   English        submitted by Mary Wanjiku   2h ago   [Review →]     │    │
│ │   Kiswahili      submitted by Mary Wanjiku   2h ago   [Review →]     │    │
│ │   Science        submitted by Mary Wanjiku   2h ago   [Review →]     │    │
│ │   ...                                                                │    │
│ └──────────────────────────────────────────────────────────────────────┘    │
│ ┌──────────────────────────────────────────────────────────────────────┐    │
│ │ Grade 5 · B                                    10 of 12 submitted    │    │
│ │ ────────────────                                                     │    │
│ │   Mathematics    submitted by Peter Otieno   3h ago   [Review →]     │    │
│ │   English        pending                             —               │    │
│ │   ...                                                                │    │
│ └──────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
```

Grouped by class. Each row: subject, submitter, time, [Review →]. Status filter defaults to `submitted` (what's pending review). Filters combine: grade → class → subject → status.

### 5.2 Review detail — `/assessment/review/:exam/:stream/:subject`

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Home / Assessment / Review / Term 1 Opener / Grade 5 · A / Mathematics       │
│                                                                              │
│ Grade 5 · A · Mathematics                                                    │
│ Submitted by Mary Wanjiku · 2 hours ago                                      │
│                                                                              │
│ ┌──────────────────────────────────────────────────────────────────────┐    │
│ │ Stats                                                                 │    │
│ │ Mean 62.4 · High 92 · Low 31 · 40 students · 4 absent                │    │
│ │ Distribution: A 3 · A- 5 · B+ 8 · B 10 · B- 6 · C+ 4 · C 3 · D+ 1   │    │
│ └──────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│ ┌──────────────────────────────────────────────────────────────────────┐    │
│ │ #    Name             Mark   Grade   Class-mean-dev    Comment       │    │
│ │ ──── ──────────────── ────── ─────── ────────────────  ─────────────  │    │
│ │ 001  Amara Njoroge    72     B       +9.6              Good work     │    │
│ │ 002  Brian Omondi     68     B       +5.6              Good work     │    │
│ │ 003  Cynthia W.       ABS    —       —                 —             │    │
│ │ ...                                                                   │    │
│ └──────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│ [Approve]  [Return to marker]  [Waive review]                                │
│                                                                              │
│ ─────────────────────────────────────────────────                            │
│ Review history                                                               │
│ ▸ No previous reviews (first submission)                                     │
│ ▸ Or: prior returns and their reasons                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Layout:**

- **Stats panel** at top: computed live from marks.
- **Grid** read-only (same component as entry page in read-only mode): #, name, mark, grade, deviation from class mean, comment.
- **Action bar** at bottom: three buttons.
- **History panel** below: previous review actions on this (class × subject) — every `exam_reviews` row.

**Actions:**

- **Approve** → `review_marks` → status `reviewed`. No modal for the common case; one click. Toasts "Approved". Returns to queue.
- **Return to marker** → `review_marks` → modal:
  - Textarea for reason (required, ≥10 chars)
  - Optional: pre-check specific rows (if returning for particular fixes)
  - Confirm → status `returned`, marker notified via `emit_notification`
- **Waive review** → `review_marks` → modal:
  - Reason required (≥20 chars)
  - Only enabled when caller has `review_marks` AND reason supplied
  - Status still moves to `reviewed` but flagged `waived = true` on `exam_reviews`

**Deputy's specific flow:** they are the primary reviewer. They do the approvals. If a returned submission gets resubmitted, it reappears in the review queue.

**Principal's specific flow:** same queue, plus they can `waive review` for edge cases.

---

## 6. Publish flow

Publishing is atomic — every class-subject must be `reviewed`, or the whole exam stays unpublishable.

### 6.1 Publish entry point

`/assessment/exams/:id/publish` (or a button on the exam detail page).

### 6.2 Publish button state

Disabled unless readiness check `open` phase all blocking = true. Tooltip on hover explains what's blocking: *"3 subjects awaiting review: Grade 5·A History, Grade 5·B History, Grade 6·A Geography."*

### 6.3 Publish drawer

```
┌─────────────────────────────────────────────────────────────────┐
│ Publish Term 1 Opener 2026                                       │
│                                                                  │
│ ⚠ This action will:                                              │
│    • Freeze all marks as version 1                               │
│    • Generate report cards for all students                      │
│    • Make results visible to students and guardians              │
│    • Snapshot each class for analytics                           │
│                                                                  │
│ Readiness: ✓ All 120 class-subjects reviewed                     │
│            ✓ 240 students have complete marks                    │
│            ⚠ 12 subject comments missing (not blocking)          │
│                                                                  │
│ ────────────────────────────────────────────────────             │
│                                                                  │
│ Type the exam name to confirm:                                   │
│ ┌─────────────────────────────────────────────────────────┐     │
│ │ Term 1 Opener 2026                                       │     │
│ └─────────────────────────────────────────────────────────┘     │
│                                                                  │
│ Notes (optional):                                                │
│ ┌─────────────────────────────────────────────────────────┐     │
│ │                                                          │     │
│ └─────────────────────────────────────────────────────────┘     │
│                                                                  │
│                          [Cancel]  [Publish Exam]               │
└─────────────────────────────────────────────────────────────────┘
```

**Confirm pattern:** type the exam name (case-insensitive match) → publish button enables. This is the same pattern we used for promotion execution — high-stakes actions get typed confirmation.

**Post-publish toast:** "Term 1 Opener 2026 published as v1. 240 report cards generated. Notifications sent to students and guardians."

**Publish is synchronous-ish.** The RPC:
1. Verifies readiness
2. Creates `exam_versions` row (v1 or vN)
3. Sets `marks.version_id = vN`
4. Sets `exam.status = 'published'`
5. Triggers per-stream snapshot build (background job via `enqueue_job`)
6. Triggers report card PDF generation (background job, one per student)
7. Emits `assessment_events` → Domain 8 fans out notifications
8. Writes audit row

The publish RPC returns quickly (~2s). Report cards appear in `/assessment/report-cards/:exam_id` as they generate (progress indicator).

### 6.4 Reopen flow

`/assessment/exams/:id` shows "Reopen window" button (only if published and caller has `reopen_window`).

Modal:
```
┌─────────────────────────────────────────────────────────────────┐
│ Reopen Term 1 Opener 2026                                        │
│                                                                  │
│ ⚠ Reopening will:                                                │
│    • Set exam back to entry_open                                 │
│    • Revert all published subjects to in_progress                │
│    • Increment to next version on re-publish                     │
│    • Notify all teachers                                         │
│                                                                  │
│ Reason (required, ≥10 chars):                                    │
│ ┌─────────────────────────────────────────────────────────┐     │
│ │                                                          │     │
│ └─────────────────────────────────────────────────────────┘     │
│                                                                  │
│                          [Cancel]  [Reopen]                     │
└─────────────────────────────────────────────────────────────────┘
```

**Reopen preserves the previous version.** `exam_versions` retains v1, marks retain their `version_id = v1` for the previously published rows. Only the currently-active marks lose their version (edit-able). On re-publish, v2 is created. Report cards for v1 remain available for historical reference (queryable via `/assessment/exams/:id/versions`).

---

## 7. Report card design brief

Matching the Maai-Mahiu card as closely as feasible, adapted for CBC and 8-4-4 dual support.

**Layout — A4 portrait. Sections top-to-bottom:**

**Header (~15%):**
- School crest (left), school name + motto (center), PO Box + phone + email (right)
- "ACADEMIC REPORT FORM — [EXAM TYPE] — ([YEAR] TERM [N])" banner bar
- Report card for [STUDENT NAME] / [TERM] / [YEAR] in top right small

**Student card (~15%):**
- Photo (left)
- Student details (center): NAME, ADM NO, GRADE (not "Form" — CBC adaptation), PREVIOUS EXAM MARK (e.g., "Grade 4 End of Year: 71%")
- Subject Performance chart (right): line graph of student mark per subject vs class mean per subject

**Summary strip (~8%):**
- Mean Grade + prev (arrow up/down), Total Marks, Total Points, Stream Position (rank/size), Overall Position (rank/size), with delta arrows vs previous exam

**Subject table (~35%):** per row: SUBJECTS, MARKS, DEV., GRADE, RANK, COMMENT, TEACHER. Trend arrows on marks vs previous exam.

**Charts + remarks (~20%):**
- Overall Performance Over Time chart (left, ~50% width): bars/line showing every published exam and the baseline previous grade mark
- Remarks (right, ~50% width): Class Teacher remark, Principal remark
- Signature line at bottom of remarks

**Footer (~7%):**
- School dates: Closing Date, Opening Date (left)
- QR code + verification code + "Scan to access" (right)
- School motto at very bottom in strip
- Physical stamp area (blank square, printed on stamp)

**Per-grade adaptations:**
- Grade 1–6: CBC (BE1–EE2) OR school default (8-4-4 for Suzzie Springs)
- Grade 7–9: CBC (CBC 2025 default)
- Playgroup, PP1, PP2: CBC pre-primary (per scale bands admin configures — likely custom)

**Template storage:** `backend/app/templates/report_card.html` (Jinja2). Receives the `exam_snapshots.payload` JSON. `pdf.css` for print styles. `branding` for school crest + motto.

**Rendering pipeline:**
1. Snapshot built and stored in `exam_snapshots.payload` (per-stream, per-version)
2. For each student in snapshot: `render_pdf` job enqueued with `document` = report card shape
3. Worker: WeasyPrint → PDF → storage bucket → `report_card_instances.pdf_storage_path` updated
4. On-demand rendering if a PDF is missing (download link triggers async job, polling notifies)

**QR code:** encodes `verification_url` = `https://verify.springs.ac.ke/r/{verification_code}`. When scanned, shows student name + exam + published marks (read-only verification page). This is a Domain 4 public route — no auth needed, but rate-limited.

**Verification code:** 6-char alphanumeric, unique per `report_card_instances` row, printed as text next to the QR. Allows manual verification if QR fails.

---

## 8. Student and guardian views

**`/assessment/results` — student's own**

- List of published exams they participated in (typically 3/year × 3 years = 9 items, ordered newest first).
- Click → detail:
  - Summary card: exam name, term, mean grade (with delta vs previous), total marks, position, class-size
  - Subject table: subject, mark, grade, deviation from mean, comment (their subject comment)
  - Trend chart (their marks over all past exams)
  - Download report card PDF button

**`/assessment/results/:exam_id` — student's specific exam**

- Full-screen report card preview (same layout as PDF, rendered inline)
- Download PDF button (fetches from `report_card_instances`)
- Back to list

**Guardian equivalent — `/assessment/children-results`**

- For each linked child: a card showing their latest published exam summary
- Click a child → that child's result list (same as student view for that student)
- Each child's report card PDF downloadable

**What students/guardians cannot see:** class averages unless we add later, teacher names (only subject names + grades for students; teacher names appear only on printed report cards because the school chose to include them), position details of classmates.

**Privacy note:** the snapshot stores class-mean per subject so we can compute deviations. Students see "Your mark: 72% · Class mean: 62% · Deviation: +10". This is standard practice. The Maai-Mahiu card shows it. We keep it.

**Report card download:** if `pdf_storage_path` is null (still generating), the button shows "Generating…" with a refresh option. Once generated, direct download.

---

## 9. Class teacher "My Classes" page (post-submission)

For a class teacher, this is their home base after marks are in. `assessment.exam.review_marks` is NOT required — this is their own class.

**`/assessment/my-classes`**

Grid of class cards, one per class they're class teacher of (usually 1):

```
┌───────────────────────────────────────────────────────────────────────┐
│ Grade 5 · A · Term 1 Opener 2026                                       │
│                                                                        │
│ Status: 12 of 12 subjects submitted · 12 reviewed                     │
│ Mean grade: B+  ·  High 92% ·  Low 31%                                │
│                                                                        │
│ [View class results]  [Write comments (8 left)]  [Export marklist]    │
└───────────────────────────────────────────────────────────────────────┘
```

**`/assessment/my-classes/:stream_id/:exam_id`**

Full class view. Two tabs:

- **Overview:** class-wide summary (mean, high, low, distribution, per-subject means, grade distribution chart)
- **Students:** table of students with their per-subject marks, overall grade, position, comment progress. Click a student → per-student exam view with all their marks, comments, report card preview (if published)

**Actions available:**
- **Export marklist** with options drawer:
  - Include section breakdown (P1, P2 columns)
  - Include ranks (per-subject and overall)
  - Include means and deviations
  - Include comments
  - Include teacher names
  - Format: CSV or XLSX
- **Write comments** — class-teacher comment per student (required for readiness check). Same keyboard nav as entry grid but for comments only.
- **View report cards** — if published, list of students with per-student PDF download.

**Why this matters:** a class teacher's day-to-day work after submission is looking at their class's results, writing comments, exporting for parent meetings, printing report cards. This page is their cockpit.

---

## 10. Admin pages

### `/assessment` — landing

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Assessment                                                                  │
│                                                                              │
│ Current: Term 1 Opener 2026   Entry open · closes in 2d 4h                    │
│ Progress: 105 / 120 subjects submitted · 87 reviewed · 0 published          │
│                                                                              │
│ [Open exam] [Review queue] [Publish (disabled)]                              │
│                                                                              │
│ Recent exams:                                                                │
│ ┌───────────────────────────────────────────────────────────────────────┐  │
│ │ 2026 Term 1 Opener        Entry open      105/120        [View]      │  │
│ │ 2025 Term 3 End of Year   Published v1    —              [View]      │  │
│ │ 2025 Term 3 Midterm       Published v2    —              [View]      │  │
│ │ ...                                                                   │  │
│ └───────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│ [All exams] [Grade scales] [Report cards]                                    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### `/assessment/exams` — full list

Table: name, term, type, dates, status, submissions progress, review progress, published versions, actions.

### `/assessment/exams/:id` — exam detail

Header with exam metadata + status badge.
- Tabs: Overview / Timeline / Allocations / Readiness / Versions / Report Cards
- Overview tab: progress visualizations (bar for submissions, bar for reviews), per-class grid status (color-coded cells showing each class-subject's state), quick actions (publish, reopen if published, deactivate)

### `/assessment/exams/:id/timeline` — edit dates

- Date pickers for entry_open_at, entry_close_at, review_open_at, review_close_at
- Suggested dates based on term start (auto-derived)
- Manual override panel for window state (e.g., admin manually opens early)
- Confirm-dialog for state transitions that require confirmation (e.g., force-closing entry)

### `/assessment/exams/:id/allocations` — assignment

Grid: rows = classes, columns = marker, reviewer.
- Marker: dropdown of eligible teachers (any staff with teaching role). Shows their current class count. Enforces one class per teacher unless admin toggles "allow dual assignment" per class.
- Reviewer: dropdown of eligible reviewers (principals, deputies, and any teacher granted `review_marks`). Optional — null means "any reviewer".
- Bulk assign from previous exam (same class marker as last exam)
- Coverage: shows "10 of 12 classes assigned markers" with link to unassigned list.

### `/assessment/exams/:id/readiness` — readiness dashboard

Live panel reusing the `close` and `open` phase checks.

### `/assessment/exams/:id/publish` — publish flow

See §6.3.

### `/assessment/grade-scales` and `/assessment/grade-scales/:id`

Scale list + editor. Create new scale with N bands (min, max, label, points). Set as default.

### `/assessment/report-cards/:exam_id`

Batch view: list of all students across all classes, PDF generation status, batch download as ZIP.

---

## 11. Home primary sections per role

Registered in `assessment/register.ts`. All gated by `assessment.exam.read` at minimum.

### Admin (super_admin, principal, deputy)

**`AssessmentAdminHomeSection`** (scope: `admin`)

- Current exam name + status badge
- Entry progress bar
- Review progress bar
- Publish readiness check summary (blocking issues listed)
- Quick links: Exams list, Grade scales, Report cards
- Recent activity: last submitted/reviewed/published events (mini timeline)

### Subject teacher

**`AssessmentSubjectTeacherHomeSection`** (scope: `subject_teacher`)

- For each (class × subject) they're assigned to mark (as class marker):
  - Subject name, class, status badge, "Enter marks" or "Awaiting review" or "Returned — review reason"
- Empty state: "No entries assigned"

### Class teacher

**`AssessmentClassTeacherHomeSection`** (scope: `class_teacher`)

- For their class:
  - Overall progress: X of Y subjects submitted, X of Y reviewed
  - Their comment-writing progress ("8 of 40 comments written")
  - Status badge
  - "View class results" (post-submission only), "Write comments" (post-submission)

### Student

**`AssessmentStudentHomeSection`** (scope: `student`)

- Latest published exam: mean grade + delta, total marks, position
- Top 3 subjects with grades
- "View full results" → `/assessment/results`

### Guardian

**`AssessmentGuardianHomeSection`** (scope: `guardian`)

- For each child: latest published exam card (name, mean grade, "View results" link)

### Bursar and staff

No primary section. Bursar accesses `/assessment/results` (read-only) if ever needed but no home tile.

---

## 12. Slot contributions

| Entity | Section | Component | Permission |
|---|---|---|---|
| `student` | `assessment` | `StudentResultsSection` | `assessment.exam.read` |
| `stream` | `assessment` | `StreamExamHistorySection` | `assessment.exam.read` |
| `staff` | `assessment` | `StaffAssessmentActivitySection` | `assessment.exam.read` (shows their recent entries/reviews) |
| `user` | `assessment` | `UserAssessmentActivitySection` | `assessment.exam.read` (same as staff, via profile_id) |

**`StudentResultsSection`** on `/people/students/:id`:
- Latest 3 published exams with mean grade, subject count, report card download
- Collapsed by default, expandable

**`StreamExamHistorySection`** on `/academic/streams/:id`:
- All published exams for this stream with class means per exam, and a mini trend chart

**`StaffAssessmentActivitySection`** on `/people/staff/:id`:
- Recent mark entries submitted, reviews received (if reviewer), reports generated

**`UserAssessmentActivitySection`** on `/identity/users/:id`:
- Same, gated by user having a staff record

---

## 13. Empty, loading, error states

Every page has these defined. Excerpt:

**Entry page:**
- **Empty (no assignments):** "You have no classes assigned for this exam. Contact the principal if this is unexpected."
- **Loading (class × subject data):** skeleton rows for the grid, spinner in submit panel
- **Error (network, non-retryable):** "Could not load marks. [Retry]"
- **Error (forbidden):** "You don't have permission to enter marks for this class. Contact the principal."
- **Error (window closed):** shows read-only view with banner "Entry closed [time]"

**Review page:**
- **Empty (nothing to review):** "No submissions awaiting review. Check back when teachers submit."
- **Loading:** skeleton list
- **Error:** retry button

**Report card generation:**
- **In progress:** progress bar with student count
- **Partial:** list with per-student status
- **Failed:** retry per student

**Student/guardian view:**
- **Empty (no published exam):** "Results will appear here once your teachers publish your exams."
- **Loading:** skeleton
- **PDF generating:** "Generating PDF… [refresh]"

---

## 14. Delivery split — confirmation

Same six parts as Discussion 1, plus one addition:

| Part | Backend / Frontend | What ships |
|---|---|---|
| **4.1** | Backend | Migration `0028`: schema, grade scales, seeding trigger, permissions, role bundles, `assessment_settings`, verify, seed fixture. Plus minimal admin exam list at `/assessment/exams` |
| **4.2** | Backend + admin UI | Timeline editor, allocations page, readiness framework, exam detail page |
| **4.3A** | Backend | Mark entry RPCs — save draft, submit, audit batches, window guards, scope enforcement |
| **4.3B** | Frontend | The entry page in full detail (grid, keyboard nav, mobile numeric, sections, absent toggle, session draft save, comment per subject) |
| **4.4** | Backend + frontend | Review page, return flow, waive flow, publish flow, reopen flow, version history |
| **4.5** | Backend + frontend | Report card template, PDF pipeline, snapshots, `report_card_instances`, student/guardian views, batch generation, QR verification |

**One addition from Discussion 2:** a **Part 4.6** for polish — home primary sections, slot contributions, edge-case refinements. Or fold into 4.5. I recommend **fold into 4.5** to keep the domain at 6 parts.

**Delivery order:** 4.1 → 4.2 → 4.3A → 4.3B → 4.4 → 4.5.

---

## 15. Open questions — one remaining

**Q-C. Marker's "class owner" scope.** You said "each teacher can only be assigned to one class" as marker. When teacher X is marked for Grade 5·A, does their view of `/assessment/entry` show all subjects of Grade 5·A (all 8+) as their responsibility? Or does the marker enter only the subjects they personally teach (Math, English — say 2 subjects — as their subject allocations)? This changes the entry list size dramatically.

Your words: "the admin/principal assigns classes to teachers — this is to any teacher with the role subject teacher or class teacher... each teacher can only be assigned to one class."

My reading: **marker = the class-level entry owner, responsible for entering ALL subjects in that class** regardless of their subject-teaching role. So a class teacher of Grade 5·A enters marks for Math, English, Kiswahili, Science, Social Studies, CRE, Creative Arts, PE — all 8 subjects. Subject teachers who aren't class marker don't enter marks at all.

But some schools split: class marker enters the "class teacher subjects" and subject teachers enter their own. **Which is your model?**

This determines Part 4.3A's scope checks and Part 4.3B's subject list size. My recommendation: **class marker enters all subjects**. Simpler workflow, single point of accountability per class, matches the "one class per teacher" you described.

---

## 16. Ready signal

Answer Q-C and I'll ship Part 4.1 with a full backend — migration, grade scales, exam seeding, permissions, verify, fixture, plus the initial admin exam list page. No further discussion needed.

After 4.1 is frozen and validated, we move to 4.2 (timeline + allocations). The UI for those is not speculative — it's in §10 and §4.4 of this discussion, ready to encode.

**Confirm Q-C and we proceed to code.**