# Domain 4 — Assessment & Exams — Discussion 1: Foundation & Contract

Read this as the contract. No UI sketches here; those land in Discussion 2. Once locked, every UI decision in Discussion 2 falls out of these rules, not the reverse.

The two images you attached (Zeraki Analytics + Maai-Mahiu report card) set the bar for what we're matching and extending. The report card image is the most consequential — it tells me exactly what the frozen snapshot must contain, and it tells me the school's existing workflow uses these metrics: mean grade, total marks, total points, stream position, overall position, per-subject deviation, per-subject rank, teacher comments, class-teacher remark, principal remark, and KCPE baseline. Every one of those goes into the snapshot.

---

## 1. Scope

**In scope (v1.0 of Domain 4):**
- **Exam cycle** — opener, midterm, end-of-term, with term-3's end-of-term labeled end-of-year. Seeded automatically when a Domain 1 term is created.
- **Exam setup** — dates, per-class marker assignment (with dual-assignment escape hatch), reviewer assignment.
- **Mark entry** — per (class × subject × student), with optional sub-sections per subject (e.g. English Paper 1 / Paper 2). Entry window gated by exam state.
- **Submission** — class-level submission by the marker.
- **Review** — principal / deputy / explicitly-assigned reviewer.
- **Publishing** — atomic, whole-exam, gated by all submissions + all reviews. Snapshots per stream.
- **Report cards** — generated as PDFs via `<DocumentRenderer>`, using the Maai-Mahiu layout as the design reference.
- **Versioning & immutability** — post-publish corrections go through reopen → re-publish cycle with version increments.
- **Class teacher post-submission access** — full read + export of every record in their class.
- **Student and guardian views** — published results only.
- **Grade scales** — both 8-4-4 (A–E) and CBC (BE1–EE2), plus admin-created custom scales.
- **Offline mark entry** — required (per your confirmation).

**Explicitly out of scope for Domain 4 v1.0** (deferred with reasons):
- **Custom (continuous) assessments** — the catalog has `assessment.custom.read/create`, but they're a distinct entity from exams. Deferred to v4.x. Note this in the A6 register.
- **Cross-term or year-end aggregation** — you said each exam weighs equally and independently. No aggregate rows. If the school later wants a term aggregate, it's an additive later part.
- **Subject rank across streams** — v1 gives per-class rank only. Cross-class rank ("Amara is 15th of 240 students in Grade 5") is an additive feature.
- **Report card PDF template design** — ships as a working template in Part 4.5. Iterated to match the Maai-Mahiu layout in v4.x if the first iteration isn't good enough.
- **Behavioral/conduct grading** — the Maai-Mahiu card doesn't have it. Confirm it's not needed; if needed, we add a `conduct` column later.

---

## 2. Grade scale system

This is your first answer's biggest lever. Two families, both required, school sets default.

**8-4-4 (Kenya, traditional):**
| Band | Range | Points |
|---|---|---|
| A | 80–100 | 12 |
| A- | 75–79 | 11 |
| B+ | 70–74 | 10 |
| B | 65–69 | 9 |
| B- | 60–64 | 8 |
| C+ | 55–59 | 7 |
| C | 50–54 | 6 |
| C- | 45–49 | 5 |
| D+ | 40–44 | 4 |
| D | 35–39 | 3 |
| D- | 30–34 | 2 |
| E | 0–29 | 1 |

**CBC (2025+):**
| Band | Range | Points |
|---|---|---|
| EE1 | 90–100 | 8 |
| EE2 | 75–89 | 7 |
| ME1 | 58–74 | 6 |
| ME2 | 41–57 | 5 |
| AE1 | 31–40 | 4 |
| AE2 | 21–30 | 3 |
| BE1 | 11–20 | 2 |
| BE2 | 0–10 | 1 |

**Both seeded** in migration `0028`. Admin can create a custom scale (e.g. "Suzzie Modified CBC") with N bands, own labels, own ranges, own points. A **school-level default** in `people_settings`-style config or a new `assessment_settings` singleton.

**Per-grade-level scale assignment.** Grade 7–9 might use CBC while Grade 1–6 use a variant. But because the Maai-Mahiu card clearly uses 8-4-4, and we're matching the school's existing behavior, I recommend the school default is **8-4-4** and admin can flip to CBC per academic year or globally.

Grade → points mapping happens at mark calculation time (stored on `marks.grade` and `marks.points`), so scale changes post-hoc don't retroactively alter history. Historical marks keep their historical grades.

**Total points on the report card** = sum of `marks.points` across all subjects.

**Mean grade** = the grade of the average percentage across all subjects, computed against the assigned scale. (E.g. if the student averages 71%, mean grade = B+ in 8-4-4.)

---

## 3. The workflow state machine

Two-level state: **exam-level** and **per-class-per-subject**. Every state transition emits a `pg_notify` on `assessment_events` and an audit row.

### Exam-level states

```
draft → scheduled → entry_open → entry_closed → review_in_progress → published
  ↓         ↓            ↓              ↓              ↓
cancelled cancelled cancelled      entry_open    entry_open (reopen with reason)
```

| State | Entry | Exit | Who triggers |
|---|---|---|---|
| `draft` | Admin creates exam | Admin saves dates + allocates all classes | `exam.create` |
| `scheduled` | Admin saved setup | Auto at `entry_open_at` OR admin manual | auto / `exam.schedule` |
| `entry_open` | Window opened | Auto at `entry_close_at` OR admin manual | auto / `exam.close_window` |
| `entry_closed` | Window closed | Auto at `review_open_at` OR admin manual | auto / `exam.review_marks` |
| `review_in_progress` | Reviewers working | Admin publishes (gates below) | `exam.publish` |
| `published` | Frozen | Admin reopens with reason | `exam.reopen_window` |
| `cancelled` | Terminal (but reactivatable) | Admin reactivates | `exam.create` |

**Publishing gates:**
1. Every (class × subject) is `submitted` or `reviewed` (no `pending`, no `in_progress`, no `returned`)
2. Every (class × subject) with `submitted` has been `reviewed` (or the reviewer has explicitly waived)
3. Admin types the exam name to confirm ("PUBLISH Chemistry Openers Term 1 2026")

Atomic — all classes publish together, or none.

### Per-class-per-subject states

This is the granular state. Each (exam × stream × subject) row in `exam_subject_status` follows:

```
pending → in_progress → submitted → reviewed → (published on exam publish)
              ↓              ↓           ↓
           pending        returned    returned
```

| State | Meaning |
|---|---|
| `pending` | No marks entered yet |
| `in_progress` | Some marks saved as drafts, none submitted |
| `submitted` | Marker clicked Submit; awaiting reviewer |
| `returned` | Reviewer returned for correction (with reason) |
| `reviewed` | Reviewer approved; ready to publish |
| `published` | Exam was published while in `reviewed` state; frozen |

**Returning for correction** sends the class-subject back to `in_progress`. The marker sees the reason on the entry page. After resubmitting, state returns to `submitted`.

**Reopening a published exam** sets the whole exam to `entry_open` again. All published subjects revert to `in_progress`. A `new_version` increments. On re-publish, a new `timetable_versions`-style version row is created; historical published snapshots are preserved.

### Version history

Each publish creates a `exam_versions` row: `(exam_id, version_number, published_at, published_by, notes)`. Reopen-then-republish creates v2, v3... Published marks reference their version. The latest version is what's "current" for reporting; historical versions queryable for audit.

---

## 4. Data model

Ten tables. Every column tied to a workflow need.

### 4.1 `grade_scales`
- `id`, `school_id`, `name` ("Kenya 8-4-4", "CBC 2025", "Suzzie Custom A", etc.)
- `is_default` (partial unique: one default per school)
- `is_active`
- `created_at`, `updated_at`

### 4.2 `grade_scale_bands`
- `id`, `scale_id`, `label` ("A", "B+", "EE1"), `min_percentage`, `max_percentage`, `points` (12..1 for 8-4-4, 8..1 for CBC), `sort_order`
- Unique `(scale_id, label)`, `(scale_id, sort_order)`
- Constraint: no band overlaps, no gaps (enforced in RPC on save)

### 4.3 `assessment_settings` (singleton)
- `id = 1`, `school_id`
- `default_grade_scale_id`
- `auto_seed_exams_on_term_create` (default true)
- `default_max_marks_per_subject` (default 100)
- `entry_open_lead_days` (default 0 — auto-opens on the configured date)
- `entry_close_lead_days` (default 0)
- `review_open_lead_days` (default 1 — one day after entry closes)
- `publish_requires_all_reviews` (default true)

### 4.4 `exams`
- `id`, `school_id`, `term_id` (FK → academic_terms), `year_id` (denormalized for query)
- `name` ("Term 1 Opener 2026")
- `exam_type` enum: `opener`, `midterm`, `end_of_term`, `end_of_year`
- `sequence` (1, 2, 3 within the term — allow re-seeding if admin cancels)
- `entry_open_at`, `entry_close_at`, `review_open_at`, `review_close_at` — all nullable (admin can leave auto-derivation)
- `status` enum (see §3)
- `is_active` (deactivation not deletion — per your instruction)
- `deactivated_at`, `deactivated_by`, `deactivation_reason`
- `current_version_id` (FK to `exam_versions`, null until first publish)
- `created_at`, `updated_at`, `created_by`

### 4.5 `exam_versions`
- `id`, `exam_id`, `version_number` (1, 2, 3...)
- `published_at`, `published_by`, `notes` (free text; on reopen, the reopen reason is captured here)
- Unique `(exam_id, version_number)`

### 4.6 `exam_streams`
Per-exam, per-stream. Every active stream in the year gets a row when the exam is scheduled.
- `id`, `exam_id`, `stream_id`
- `marker_profile_id` (FK → auth.users) — who enters marks for this class
- `marker_assigned_at`, `marker_assigned_by`
- `is_dual_assigned` (bool; true when admin enabled dual-class assignment)
- `reviewer_profile_id` (FK → auth.users, nullable — null means "any principal/deputy can review")
- Unique `(exam_id, stream_id)`
- **Partial unique** on `marker_profile_id where is_dual_assigned = false` per exam — enforces "one class per marker" by default, and the flag lets admin override when deficient.

This is where your "each teacher can only be assigned to one class, unless deficient" rule lives, enforced at the DB level.

### 4.7 `exam_subjects`
Per-exam, per-subject. If a subject has sub-sections (papers), they're defined here.
- `id`, `exam_id`, `subject_id`
- `max_marks` (default 100, must convert to /100 in aggregation)
- `has_sections` (bool)
- `sections` (jsonb) — `[{ label: "Paper 1", max_marks: 50, sort_order: 1 }, { label: "Paper 2", max_marks: 50, sort_order: 2 }]`
- `total_max_marks` (computed: sum of section maxes if sections, else `max_marks`) — denormalized for performance
- Unique `(exam_id, subject_id)`

This lets English be split into Paper 1 / Paper 2 in the exam config, with the entry page rendering the split. And it lets Kiswahili be a single 100-mark subject.

### 4.8 `exam_subject_status`
Per (exam × stream × subject). The workflow state for each cell of the assignment grid.
- `id`, `exam_id`, `stream_id`, `subject_id`
- `status` enum: `pending`, `in_progress`, `submitted`, `returned`, `reviewed`, `published`
- `submitted_at`, `submitted_by`
- `reviewed_at`, `reviewed_by`
- `return_reason` (nullable text, only set when status = `returned`)
- `returned_at`, `returned_by`
- `last_marked_at` (for staleness detection)
- Unique `(exam_id, stream_id, subject_id)`

### 4.9 `marks`
The actual marks. One row per (exam × stream × subject × student).
- `id`, `exam_id`, `stream_id`, `subject_id`, `student_id`
- `raw_marks` (numeric, 0..`exam_subjects.max_marks`) — used when `has_sections = false`
- `sections` (jsonb) — used when `has_sections = true`: `[{ label: "Paper 1", marks: 40 }, { label: "Paper 2", marks: 32 }]`
- `total_marks` (numeric, computed — sum of sections if sections, else `raw_marks`)
- `percentage` (numeric, computed — `total_marks / total_max_marks * 100`)
- `grade` (text, computed at save — the scale band label)
- `points` (smallint, computed at save — the scale band points)
- `entered_by`, `entered_at`, `updated_at`
- `version_id` (FK → `exam_versions`, null until published)
- `is_active` (soft-delete for absent/withdrawn students: mark exists but doesn't count)

Unique on `(exam_id, stream_id, subject_id, student_id)` — one mark per student per subject per exam.

**Grades and points stored, not computed on read.** This freezes the grade at entry-time scale. If the admin changes the scale later, historical grades stay coherent.

### 4.10 `exam_reviews`
The audit trail of every review action, separate from `exam_subject_status`.
- `id`, `exam_id`, `stream_id`, `subject_id`
- `action` enum: `submitted`, `returned`, `approved`, `waived`
- `actor_profile_id`
- `reason` (nullable text; required for `returned` and `waived`)
- `created_at`

Every reviewer click leaves a row. When the class teacher or admin investigates "why was Grade 5 A Math returned on Nov 15," this is the answer.

### 4.11 `exam_snapshots`
Per-stream, per-publish-version. Frozen.
- `id`, `exam_id`, `stream_id`, `version_id`
- `payload` (jsonb) — everything needed to reconstruct the report card without joins:
  - `exam_meta`: name, type, dates
  - `stream_meta`: name, grade
  - `students`: array of { student_id, full_name, admission_number, photo_url, total_marks, percentage, grade, points, subject_marks: [{subject_id, name, marks, percentage, grade, points, rank_in_class, deviation_from_mean, comment, teacher_name}], mean_grade, stream_position, class_size }
  - `class_stats`: per-subject means, deviations, class ranks
  - `grade_distribution`
  - `comments`: per student { class_teacher_comment, principal_comment }
- `published_at`

This is what Domain 10 reads. It's also what the report card renders from — no joins, no drift.

### 4.12 `exam_comments`
Per (exam × student). Two comments per report card.
- `id`, `exam_id`, `student_id`
- `class_teacher_comment` (text, nullable), `class_teacher_commented_at`, `class_teacher_commented_by`
- `principal_comment` (text, nullable), `principal_commented_at`, `principal_commented_by`
- Unique `(exam_id, student_id)`

### 4.13 `exam_audit_batches`
Batch-level audit for mark entry sessions (not per keystroke).
- `id`, `exam_id`, `stream_id`, `subject_id`, `marker_profile_id`
- `session_started_at`, `session_ended_at`
- `session_id` (uuid, generated client-side per entry page session)
- `changed_count` (int — how many student marks touched)
- `changes` (jsonb) — `[{ student_id, old_marks, new_marks }]`
- `submitted` (bool — was submission triggered at end of session?)

Audit via `fn_permission_audit` on every state transition. `exam_audit_batches` is the fine-grained trail for mark changes.

### 4.14 `report_card_instances`
Per (exam × student). Contains the verification code, QR payload, PDF URL.
- `id`, `exam_id`, `student_id`, `stream_id`
- `verification_code` (text, unique — 6-char alphanumeric)
- `verification_url` (text)
- `pdf_storage_path` (nullable until generated)
- `pdf_generated_at`, `pdf_size_bytes`
- `viewed_at` (when the student first accessed it — analytics)
- Unique `(exam_id, student_id)`

---

## 5. Mark entry model — sections and totals

This deserves its own section because it's the trickiest piece of the schema.

**Simple case (no sections):** English is a 100-mark subject. Teacher enters `raw_marks = 72`. `total_marks = 72`, `percentage = 72`, `grade = B+`, `points = 10`.

**Sections case:** English is split into Paper 1 (50 marks) and Paper 2 (50 marks). Teacher enters Paper 1 = 40, Paper 2 = 32. App computes `total_marks = 72`, `total_max_marks = 100`, `percentage = 72`. Same grade and points.

**Uneven sections:** Some subject splits 30/70. `total_max_marks` = 100 (which is enforced — the sum of section maxes must be 100 for the exam subject). Percentage stays comparable across subjects.

**What if section maxes sum to something other than 100?** Rejected at `exam_subjects` save. Admin must configure section maxes that sum to exactly 100. That way percentage math is uniform. If they *really* want 40/80, they can — total = 120 — but then we normalize: `percentage = (sum of section marks) / 120 * 100`. **Recommendation:** enforce sum = 100 and reject otherwise. Simpler, matches the school's actual practice (Maai-Mahiu report shows all subjects out of 100).

**Absent students.** A student who missed the exam has an empty mark. `is_active = false` on the `marks` row OR `raw_marks = NULL`. The report card shows "—" and the subject is excluded from the mean. The student's total_marks is "N/A" for that exam. Admin marks them absent during entry via a dedicated "Absent" toggle in the grid.

**Change tracking.** When a mark is re-entered after submission (during a reopen window), `exam_audit_batches` captures the delta. `marks.updated_at` reflects the change time.

---

## 6. Permissions

Existing (catalog):
- `assessment.exam.read`, `.create`, `.schedule`, `.enter_marks`, `.submit_marks`, `.review_marks`, `.publish`, `.close_window`, `.delete`
- `assessment.report_card.read`, `.generate`, `.publish`
- `assessment.snapshot.read`
- `assessment.custom.read`, `.create`

**New permissions to add** (proposed, migration `0028`):

| Permission | Reason |
|---|---|
| `assessment.exam.reopen_window` | Distinct from `close_window` — reopening a published exam is a high-stakes action. Separating it enables a different grant set (e.g., admin can close but not reopen). |
| `assessment.exam.assign_markers` | Assigning who enters marks per class. Distinct from `.schedule` (which is about dates). Enables deputy to handle marker assignment while principal handles dates. |
| `assessment.exam.assign_reviewers` | Assigning per-class reviewers. Same reasoning. |
| `assessment.exam.comment.write` | Class teacher comments on report cards. Distinct from `.review_marks`. |
| `assessment.exam.comment.principal` | Principal's own comment. Distinct from class teacher's. |
| `assessment.exam.audit.read` | Read the audit trail for exams. Distinct from `assessment.snapshot.read`. |
| `assessment.exam.export` | Export marklists, report batches. Distinct from `assessment.report_card.read`. |
| `assessment.grade_scale.manage` | Create/edit grade scales. Distinct from `.exam.create`. |
| `assessment.exam.deactivate` | Deactivate (soft-delete) an exam. Distinct from `.delete` (which is unused — we don't delete). |

That's 9 new permissions. Total assessment catalog becomes 24.

**Role bundles** (added in `0028`):

| Role | Assessment permissions |
|---|---|
| **super_admin** | All (bypass) |
| **principal** | All except `comment.write` (class teacher writes their own) |
| **deputy** | All except `publish` and `reopen_window` — deputy reviews, principal publishes |
| **bursar** | `exam.read` only (for fee context — needs to know a student did an exam), `report_card.read` |
| **class_teacher** | `exam.read`, `enter_marks`, `submit_marks`, `comment.write`, `export`, `report_card.read`, `snapshot.read` (own class only via scope) |
| **subject_teacher** | `exam.read`, `enter_marks`, `submit_marks`, `report_card.read` (own classes only via scope) |
| **student** | `exam.read`, `report_card.read` (own only) |
| **guardian** | `exam.read`, `report_card.read` (children only) |
| **staff** | `exam.read` (for context — school schedule), `report_card.read` (nothing, actually — no) — **staff gets `exam.read` only** |

---

## 7. Readiness framework

Domain 1 already ships `academic_term_readiness_checks`. Domain 4 registers checks into it. Two phases: `close` (before exam `entry_open` transition) and `open` (before `published` transition). Reuse the existing `severity` mechanism (`blocking` / `warning`).

**Checks registered by `0028`:**

| Phase | Code | Severity | Check |
|---|---|---|---|
| `close` (before entry-open) | `all_classes_assigned_markers` | blocking | Every active stream has a marker assigned for this exam |
| `close` | `all_subjects_configured` | blocking | Every (class × subject) has an `exam_subjects` row (with sections configured if any) |
| `close` | `entry_window_in_future` | warning | `entry_open_at` is set and in the future |
| `open` (before publish) | `all_marks_submitted` | blocking | No (class × subject) is `pending` or `in_progress` or `returned` |
| `open` | `all_marks_reviewed` | blocking | Every submitted (class × subject) is `reviewed` |
| `open` | `no_zero_marks_unexplained` | warning | No student has a 0 mark without being flagged absent |
| `open` | `comments_provided` | warning | All class-teacher comments written |

Evaluators are RPCs of the shape `exam_eval_check_*(p_exam_id uuid) → jsonb`. Registered via the existing `academic_register_term_check` (which I'll extend slightly to accept an `exam_id` — wait no, the framework passes term_id. I need a small extension.)

Actually let me check Domain 1's signature: `academic_register_term_check(p_phase, p_code, p_label, p_description, p_severity, p_evaluator_rpc)` and `academic_evaluate_term_checks(p_term_id, p_phase)`. The evaluator takes `p_term_id`.

For exams, the natural pivot is `exam_id`, not `term_id`. Two options:
- **(a)** Add an `assessment_register_exam_check(...)` and `assessment_evaluate_exam_checks(p_exam_id, p_phase)` — parallel framework in Domain 4, reusing the same structure but different pivot.
- **(b)** Generalize Domain 1's framework to accept `p_entity_type, p_entity_id`. Bigger change, breaks freeze.

Recommend (a). Domain 4 ships a parallel readiness framework in `0028`, same shape, different table `assessment_exam_readiness_checks` and RPCs. Cost: ~80 lines. Benefit: no Domain 1 churn.

---

## 8. Cross-domain contracts

**Domain 4 consumes:**
- Domain 1: `academic_terms`, `academic_streams`, `academic_grades`, `academic_years` — for term linkage, stream names, grade labels
- Domain 2: `students`, `student_stream_history` — for student roster per class at the time of the exam
- Domain 3: `teaching_allocations` — for default marker suggestion (admin can override); `subjects` for the subject catalog
- Domain 0: `auth.users`, `identity_profiles`, `user_roles`, `roles`

**Domain 4 publishes:**
- **To Domain 5 (Attendance):** `assessment_events` channel emits `exam.window_opened`, `exam.window_closed`. Domain 5 will show an "Exam week" indicator on register pages — no enforcement, informational.
- **To Domain 7 (Finance):** read-only exposure of per-stream mean marks, per-student total marks — for parent-facing fee reports ("Your child scored 72% overall")
- **To Domain 8 (Communication):** `assessment_events` for notification fan-out on entry-open, review-returned, publish-complete
- **To Domain 10 (Analytics):** `exam_snapshots.payload` — the full frozen dataset per stream
- **To Domain 11 (Settings):** the singleton `assessment_settings` is managed in Domain 11's settings shell as an "Assessment" section

**A6 additions (at Discussion 1 close, formalised in migration):**
- `D-62` — `assessment_events` pg_notify channel — 5/8/10 → 4
- `D-63` — `exam_snapshots.payload` read by Domain 10 — 10 → 4
- `D-64` — Exam "exam week" indicator surface for Domain 5 (informational, no enforcement) — 5 → 4
- `D-65` — Custom (continuous) assessments deferred out of Domain 4 v1.0 — 4 internal
- `D-66` — `default_grade_scale_id` read by report card generator — 4 internal

**Trigger integration (from Domain 1's side):** When a term is created (via `academic_create_term` or `academic_create_year`'s auto_terms), Domain 4 needs to auto-seed the 3 exams. But Domain 1's RPCs are frozen. Solution: an `INSERT` trigger on `academic_terms`:

```sql
create trigger seed_exams_on_term_insert
  after insert on public.academic_terms
  for each row execute function public.assessment_seed_exams_for_term();
```

The trigger only fires if `assessment_settings.auto_seed_exams_on_term_create = true` (default true). It inserts 3 exams (opener, midterm, end_of_term — the last labeled end_of_year if term.sequence = 3), with placeholder dates and status `draft`. Admin configures the actual dates afterwards. This is additive — it doesn't modify Domain 1, just reacts to Domain 1's inserts.

---

## 9. Delivery split

Six parts. Each frozen independently. Parts 4.3 split into A and B.

| Part | Scope | Backend / Frontend |
|---|---|---|
| **4.1** | Schema, grade scales, exam types, seeding trigger, permissions, `assessment_settings`, verify scripts, fixture | Backend only. UI = admin exam list at `/exam` |
| **4.2** | Timeline page (dates + workflow control), marker/reviewer assignment, readiness checks | Mostly backend + admin UI |
| **4.3A** | Mark entry RPCs — save draft, submit, audit batching, window guards, scope enforcement. Verify scripts. | Backend only |
| **4.3B** | Mark entry UI — the grid, keyboard nav, mobile numeric keyboard, per-class flow, absence toggle, split-subject entry, session draft saves | Frontend only — the biggest single UI in the app |
| **4.4** | Review page, return-to-teacher flow, review audit trail, publish flow with confirmations, version history, reopen | Backend RPCs + deputy/principal UI |
| **4.5** | Report card template, PDF generation via `DocumentRenderer`, `report_card_instances`, verification QR, student/guardian result views, snapshot payload, analytics export | Backend PDF + frontend views + snapshot |

**Recommended sequence** — build 4.1 → 4.2 → 4.3A → 4.3B → 4.4 → 4.5.

---

## 10. What Discussion 2 will cover (not now)

- Per-role page inventory (super_admin, principal, deputy, class teacher, subject teacher, student, guardian, bursar)
- Fragment inventory — the specific `<Can>`-wrapped components per page
- The entry page spec in full detail (keyboard nav, mobile numeric keyboard, subject selector, draft save cadence, absent handling, section entry UI, submission confirm)
- The review page spec (filters by class + subject + status, return-with-reason drawer, bulk approve, publish drawer)
- Report card layout matching the Maai-Mahiu reference (photo, chart, subject table with deviation/rank/comment/teacher, trend arrows, remarks block, closing/opening dates, QR, verification code, stamp)
- The student/guardian view design
- The class-teacher post-submission "My Class" page (what you referred to — full access + export for their class)
- Empty states, error states, loading states

---

## 11. Two open questions remaining

Both are small. Answer and we're ready for Discussion 2.

**Q-A. Section max marks sum.** I proposed **enforcing section maxes to sum to 100** for all subjects. So English = Paper 1 (50) + Paper 2 (50), Kiswahili = Paper 1 (40) + Paper 2 (40) + Insha (20), Math = single 100. Is that your intent? Or should we allow e.g. 80/80 sections (total 160, normalized to 100 when computing percentage)?

My recommendation: **enforce sum = 100.** Simpler, matches the Maai-Mahiu card, and any "out of 160" subject can be scaled by admin to /100 during setup.

**Q-B. Comments — who writes what?** The Maai-Mahiu card has both a Class Teacher remark and a Principal remark. My proposal:
- **Class teacher comment** — per (exam × student). Required (readiness check warns if missing). Written by class teacher via a dedicated page or inline on the student's exam view.
- **Principal comment** — per (exam × student). Optional (readiness check warns if missing). Written by principal after review.

Is that right? Or does the school want a single generic remark per (exam × class) that applies to all students? The Maai-Mahiu card clearly shows per-student remarks ("Good work but aim higher, you have the potential..." — clearly tailored to one student). My reading is per-student.

