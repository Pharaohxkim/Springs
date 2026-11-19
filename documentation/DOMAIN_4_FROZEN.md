# Domain 4 — Assessment & Exams — FROZEN

**Status:** Frozen at **v1.1.1**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

## What this means

Every file under `src/domains/assessment/` and the migration
`0005_assessment.sql` is now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour to what the contract already specifies.
2. **Additive exports** on `index.ts` (new hooks, new badges, new rules) — a
   minor version bump. Report-card hooks (`useReportCards`,
   `useReportCardTemplates`) and their components are intentionally NOT yet
   exported; promoting them to the public API is a minor version bump.
3. **Non-breaking schema additions** on any Domain 4 table — new nullable
   columns, new indexes, new CHECK constraints. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming an exam status, altering the CBC band
boundary defaults, changing the `can_mark_exam_subject` visibility rule,
changing the marks-entry window gates, or altering the immutable snapshot
shape — requires:

1. A written revision to the Domain 4 contract.
2. A version bump to 2.0.0.
3. A migration path for existing data. Because published exams carry an
   immutable `exam_snapshots.payload`, a breaking change to the marks shape
   must also decide whether historic snapshots are re-encoded or preserved
   verbatim.
4. An audit of every downstream domain that imports from
   `@/domains/assessment`.

## Verified invariants

**Schema**

- [x] 19 tables present, RLS enabled on every table
- [x] 9 enums present with exact value sets:
      `exam_status`, `exam_type`, `cbc_band`, `review_status`,
      `custom_assessment_kind`, `custom_assessment_status`,
      `comment_author_role`, `report_card_status`,
      `report_card_template_status`
- [x] All CHECK constraints present on `exams`, `exam_subjects`,
      `exam_subject_parts`, `exam_schedules`, `exam_marks`,
      `custom_assessments`
- [x] All required unique indexes present, including:
      `exam_classes_uniq`, `exam_subjects_uniq`, `exam_subject_parts_uniq`,
      `exam_invigilators_class_uniq` (partial), `exam_invigilators_subject_uniq`
      (partial), `exam_schedules_slot_uniq`, `exam_marks_uniq`,
      `exam_marks_parts_uniq`, `exam_reviews_uniq`, `exam_snapshots_version_uniq`,
      `student_subject_comments_uniq`, `student_overall_comments_uniq`,
      `exam_report_cards_uniq`, `custom_assessment_parts_uniq`,
      `custom_assessment_marks_uniq` (partial, `part_id IS NOT NULL`),
      `custom_assessment_marks_total_uniq` (partial, `part_id IS NULL`)
- [x] 7 triggers present:
      `exams_touch_updated_at`, `exam_reviews_touch_updated_at`,
      `custom_assessments_touch_updated_at`,
      `student_subject_comments_touch_updated_at`,
      `student_overall_comments_touch_updated_at`,
      `report_card_templates_touch_updated_at`,
      `exam_marks_audit` (AFTER UPDATE, audits `marks_obtained` / `band` /
      `remarks` deltas into `exam_marks_audit`)
- [x] Idempotent rename dance in section 4.1 preserved
      (`exam_marks_new` → `exam_marks`, legacy → `exam_marks_legacy`)
- [x] 17 functions present: 14 RPCs + `compute_cbc_band` +
      `can_mark_exam_subject` + `audit_exam_marks_update`
- [x] All `REVOKE ALL ... FROM PUBLIC` / `GRANT EXECUTE ... TO authenticated`
      pairs present on every RPC
- [x] Every table carries `school_id uuid NOT NULL DEFAULT public.ssa_school_id()`
      (or an equivalent explicit `school_id` on insert via RPC)

**Seed data**

- [x] Exactly 1 row in `report_card_templates`
      (name: "Standard CBC report card", `is_default = true`,
      `status = 'active'`)
- [x] Exactly 12 rows in `comment_phrases`
      (8 subject_teacher band-specific, 3 class_teacher band-agnostic,
      1 headteacher band-agnostic)

**Functional assertions**

- [x] `compute_cbc_band(95) = 'EE2'`
- [x] `compute_cbc_band(85) = 'EE1'`
- [x] `compute_cbc_band(75) = 'ME2'`
- [x] `compute_cbc_band(65) = 'ME1'`
- [x] `compute_cbc_band(55) = 'AE2'`
- [x] `compute_cbc_band(45) = 'AE1'`
- [x] `compute_cbc_band(35) = 'BE2'`
- [x] `compute_cbc_band(15) = 'BE1'`
- [x] `compute_cbc_band` is IMMUTABLE and callable by `authenticated`
- [x] `can_mark_exam_subject` returns false for callers with no role in the
      exam, the stream, or the subject allocation
- [x] `can_mark_exam_subject` returns true for admins

**Integrity constraints**

- [x] `exam_marks_audit` and `exam_snapshots` have read-only RLS policies —
      no INSERT / UPDATE / DELETE policy exists, so direct client writes fail;
      rows are produced only by the `SECURITY DEFINER` trigger and the
      `publish_exam` RPC respectively
- [x] `exam_snapshots.payload` is `NOT NULL` and immutable by RLS design
- [x] At most one default report-card template per school
- [x] At most one published snapshot version per exam

**RLS tests (see `verify_assessment.sql` block 10)**

- [x] RLS Test 4.1: anonymous sees 0 rows in `exams`
- [x] RLS Test 4.2: anonymous cannot call `create_exam`
- [x] RLS Test 4.3: non-admin cannot call `create_exam`
- [x] RLS Test 4.4: non-admin cannot direct-insert into `exams`
- [x] RLS Test 4.5: non-admin cannot direct-insert into `exam_marks`
- [x] RLS Test 4.6: non-admin cannot direct-insert into `exam_marks_audit`
- [x] RLS Test 4.7: non-admin cannot direct-insert into `exam_snapshots`
- [x] RLS Test 4.8: non-admin cannot call `publish_exam`
- [x] RLS Test 4.9: non-admin cannot call `update_exam_status`
- [x] RLS Test 4.10: non-admin cannot call `close_edit_window`
- [x] RLS Test 4.11: non-HOD non-admin cannot call `review_exam_marks`
- [x] RLS Test 4.12: non-admin non-allocated teacher cannot call
      `save_exam_marks_batch`
- [x] RLS Test 4.13: parent/student role sees only published or archived
      exams through the read policy
- [ ] RLS Test 4.14 (deferred): allocated subject teacher can read and write
      `exam_marks` for their (stream, subject) only — run once a teacher
      account with an allocation exists
- [ ] RLS Test 4.15 (deferred): class teacher of stream S can read
      `exam_marks` for stream S via the class-teacher clause in
      `can_mark_exam_subject` — run once a class teacher account exists
- [ ] RLS Test 4.16 (deferred): HOD review flow end-to-end with a real HOD
      account

**Boundary audit**

- [x] No deep cross-domain imports inside `src/domains/assessment/`
- [x] No Domain 4 dependency from Domains 0, 1, 2, or 3
- [x] Domain 4 → siblings via barrel only
      (`@/domains/identity`, `@/domains/academic`, `@/domains/people`,
      `@/domains/teaching`)
- [x] No engine leakage
- [x] No shell-page imports from inside the domain
- [x] No raw HTTP — all reads go through the Supabase client re-exported
      from `@/lib/supabase`

## Public API (v1.1.1)

Full list in `src/domains/assessment/index.ts`. Summary:

**Types:** every entity, DTO, and enum re-exported through `./types`, plus
`ExamSnapshot`. Includes `Exam`, `ExamStatus`, `ExamType`, `ExamClass`,
`ExamSubject`, `ExamSchedule`, `ExamInvigilator`, `ExamMarks`, `ExamReview`,
`ExamSnapshot`, `CBCBand`, `CustomAssessment`, `ReportCard`, and their DTOs.

**Hooks:** `useExamList`, `useExam`, `useExamMarks`,
`usePendingOfflineMarks`, `useStudentExamResults` (includes `refetch()`), `useReviewQueue`,
`useExamSnapshots`, `useExamClasses`, `useExamSubjects`, `useCommentBank`.

**Components:** `OfflineMarksSync`, `CBCBandBadge`, `ReviewStatusBadge`,
`ExamStatusBadge`, `SubjectPerformanceCard`.

**Rules:** `computeCBCBand`, `cbcBandPoints`, `detectOutliers`.

**Constants:** `CBC_BAND_DISPLAY`, `CBC_BAND_TONE`, `CBC_BAND_ORDER`,
`CBC_BANDS`, `SSA_SCHOOL_ID` (re-export).

**Readiness checks:** `checkCreateExam`, `checkEnterMarks`,
`checkSubmitForReview`, `checkPublishResults`, `checkGenerateReportCards`.

**Version:** `ASSESSMENT_DOMAIN_VERSION = '1.1.1'`.

The review page is limited to administrators and heads of department, matching
the `review_exam_marks` RPC. The mark-adjustment control remains unavailable
until a real audited save workflow exists; a dialog must not report success
without persisting a change.

### v1.1.0 maintenance note

The public student exam results hook now exposes `refetch()` for retryable
cross-domain learner summary views. The caregiver results view lists only
published exams with parent visibility enabled, verifies the guardian link
before loading learner details, and shows the selected child’s name with a
switch-child link.

## Offline marks subsystem (inside Domain 4, NOT re-exported)

Domain 4 owns a client-side offline marks queue that lets teachers enter
marks without connectivity. It is NOT part of the cross-domain contract;
other domains must not depend on its internals. It is documented here only
so the freeze file names every subsystem that changes Domain 4's runtime
behaviour.

- `hooks/offlineMarksQueue.ts` — IndexedDB / localStorage backing store
- `hooks/replayOfflineMarks.ts` — reconnect-time replay
- `hooks/usePendingOfflineMarks.ts` — public read of the queue state
- `components/OfflineMarksSync.tsx` — public sync widget
- `components/OfflineQueueChip.tsx` — internal indicator

The replay path calls `save_exam_marks_batch` exactly as the online path
does. It does not have a separate RPC. This is deliberate: any change to
`save_exam_marks_batch`'s signature is automatically a breaking change to
the offline queue and requires a version bump.

## What Domain 5 (Attendance) inherits

- **The exam lifecycle is the source of "is an exam currently running?"**
  `useExamList` filters by term; `ExamStatusBadge` renders the lifecycle
  state. Attendance must respect the `active` / `grading` / `edit_window`
  states when deciding whether an exam-day register variant applies.
- **`ExamStatus` enum values are stable.** `draft`, `scheduled`, `active`,
  `grading`, `edit_window`, `review`, `completed`, `published`, `archived`.
  Do not hard-code a sixth state — read the exported type.
- **`computeCBCBand` and `cbcBandPoints` are the only sanctioned
  percentage → band converters.** Domain 5 computes term attendance
  percentages; if it ever needs a band-coloured display of that percentage
  (e.g. attendance tiers styled like CBC bands), use these functions, not a
  local re-implementation. The DB mirror is `public.compute_cbc_band`.
- **Domain 4 does NOT create attendance records.** It has no
  `attendance_summary` column, no attendance FK, and no RPC that writes
  attendance data. Attendance is purely Domain 5's problem.
- **The report-card generator has a known hole for attendance.** The seeded
  default template has `show_attendance: true` in its `config` jsonb, but
  the report-card renderer cannot populate an attendance summary because
  Domain 5 does not exist yet. This is Domain 4's single deferred item that
  directly affects Domain 5 (see below). When Domain 5 lands, its contract
  must add the read function that the Domain 4 report-card generator
  will consume. Domain 5 should NOT try to reach into Domain 4 to mutate
  report cards; the read direction is 4 → 5.
- **Class teachers can already see marks for their stream.** The RPC
  `can_mark_exam_subject` returns true if the caller is the stream's
  `class_teacher_id`, even when they are not the allocated subject teacher
  or an invigilator. If Domain 5's register-opening logic uses the same
  notion of "class teacher owns this", reuse the pattern; do not invent a
  parallel rule.
- **`exam_marks.max_marks` is capped at 500 per subject.** If Domain 5 ever
  needs to compute an aggregated exam score across subjects (for promotion
  or ranking), the cap means a paper's maximum is bounded and can be summed
  safely in a `numeric` accumulator.

## Deferred items (documented, not blocking)

1. **Report-card attendance summary is a placeholder.** The default
   template config requests `show_attendance: true`, but no data source
   exists. Domain 4 v1.1 will read attendance through Domain 5's barrel
   once it lands. Until then, generated report cards render the attendance
   row as an em-dash.

2. **Report-card hooks are not exported.** `useReportCards` and
   `useReportCardTemplates` exist in `src/domains/assessment/hooks/` and
   are used by the admin and student pages, but they are NOT exported from
   `index.ts`. Domain 9 (Analytics) will need them. Promoting them is an
   additive change — a v1.1 minor version bump — and requires updating the
   public API section above.

3. **`ReportCardPreview` and `ReportCardStatusBadge` components are
   internal.** Same reason as #2.

4. **`aggregateFormative.ts` is a stub.** The 30% formative component of
   the CBC grade is not yet folded into the endterm aggregate. Deferred to
   v1.1 pending a CBC formative policy decision.

5. **CBC band boundaries are hard-coded** in `compute_cbc_band` and in the
   client-side `computeCBCBand`. The migration comment explicitly says this
   becomes a lookup table in v1.1 if the school wants per-year
   configurability. Any change to the boundaries is a breaking change and
   must bump to v2.0.0.

6. **Teaching readiness checks remain unregistered** (carried forward from
   Domain 3's deferred list). The registry still comments out the four
   `teaching.*` actions because `ReadinessSnapshot` does not yet include
   Domain 3 data.

7. **`assessments` are stored via `custom_assessments`, but there is no
   `useCustomAssessments` export.** The hook exists; it is not exposed.
   Domain 5 (Attendance) does not need it, but Domain 9 likely will.

8. **`exam_invigilators.submitted_at` is set by `submit_exam_marks` but no
   downstream workflow currently depends on it.** The Domain 4 UI shows the
   submitted state, but the readiness check `checkSubmitForReview` reads
   `exams.status`, not the invigilator submission state. If Domain 5's
   exam-day register wants to know "has marking started for this paper?",
   it should read `exam_invigilators.submitted_at` directly, not the exam
   status.

None of these block Domain 5. All are additive or scoped to Domain 4 v1.1.

## Downstream consumers of this domain

| Domain | What it imports | Introduced in |
|---|---|---|
| (none yet) | — | — |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |
| 1.1.1 | 2026-10-21 | Matched review-page access to the server authorization and removed the no-op mark-adjustment action | Copilot |