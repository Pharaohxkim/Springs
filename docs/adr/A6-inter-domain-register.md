# A6 — Inter-Domain Dependency Register

Status: Living document
Date: 2026-11-07
Related: A1, A4

## Purpose

Every dependency between domains (or between a domain and the foundation)
that is not yet resolved is tracked here. When a domain freeze doc says
"deferred to a future domain" or "resolves when X lands," it points at an
entry in this register. The register is updated at every domain freeze.

## Format

Each entry has an ID, a one-line description, a direction, an owner, and a
resolution point. IDs are stable once assigned.

## Foundation entries (F-series)

Resolved inside the pre-domain build (Phases A–L). All must be done before
Domain 0 is designed.

| ID | Dependency | Owner | Resolves at |
|---|---|---|---|
| F-01 | Permission catalog const + DB mirror | Pre-domain | A2 + Phase C2 |
| F-02 | `has_permission()` SQL function | Pre-domain | Phase C2 |
| F-03 | `OfflineStore` interface + three backends | Pre-domain | Phase E1 |
| F-04 | Sync engine + adapter registration | Pre-domain | Phase E3 |
| F-05 | `BrandingProvider` | Pre-domain | Phase H1 |
| F-06 | `DocumentRenderer` (print + PDF) | Pre-domain | Phase H2 |
| F-07 | Export service (PDF/XLSX/CSV) | Pre-domain | Phase H3 |
| F-08 | Import wizard | Pre-domain | Phase H4 |
| F-09 | Realtime channel wrapper | Pre-domain | Phase I2 |
| F-10 | Notification store + realtime | Pre-domain | Phase I1 |
| F-11 | Cross-device session table + UI | Pre-domain | Phase D3 |
| F-12 | Job queue (server + worker) | Pre-domain | Phase J3 |
| F-13 | Design primitives (F2 list) | Pre-domain | Phase F2–F5 |
| F-14 | Boot state machine (anti-white-screen) | Pre-domain | Phase D2 |
| F-15 | `<Can>` / `useCan` / route guards | Pre-domain | Phase D4, G1–G3 |
| F-16 | Feature flags | Pre-domain | Phase K5 |
| F-17 | Error reporting + logging | Pre-domain | Phase K2–K3 |
| F-18 | App shell + nav + settings skeleton | Pre-domain | Phase L1–L5 |
| F-19 | `/print/...` route family | Pre-domain | Phase L6 |
| F-20 | Health dashboard skeleton (nullable slices) | Pre-domain | Phase L5 |
| F-21 | Detail slot registry (`<DetailSlots>`, registries) | Pre-domain | Phase M |
| F-22 | Caller data scope (`identity_get_my_scope`) | Pre-domain | **Phase N freeze** |
| F-23 | Effective permissions read (`identity_get_user_effective_permissions`) | Pre-domain | **Phase N freeze** |
| F-24 | Home primary section registry (`registerHomePrimarySection`) | Pre-domain | **Phase N freeze** |
| F-25 | `<RoleNote>` design primitive | Pre-domain | **Phase N freeze** |

## Domain-to-domain entries (D-series)

Each entry is a dependency that is not resolved until a specific domain
lands. The "resolves at" column names the domain (or cross-domain event)
where the dependency closes.

| ID | Dependency | From → To | Resolves at |
|---|---|---|---|
| D-01 | `promotion_log.student_id` FK to `students` | 1 → 2 | Domain 2 freeze (additive migration) |
| D-02 | Guardian search read (`searchGuardians`) | 2 → 2 | **Resolved at Domain 2 Part 2.2 freeze** — `people_search_guardians` |
| D-03 | `students.profile_id` and the Identity account link for student self-access | 0 ↔ 2 | **Resolved at Domain 2 v1.1.2** — migration `0030` adds exact-email/Student-role linking |
| D-04 | `is_exam_period()` in Domain 5 reads `exams` | 5 → 4 | Domain 5 start; if 5 ships first, stub returns false and is wired at D-04 resolution |
| D-05 | Report-card attendance summary read | 4 ← 5 | Domain 5 freeze (Domain 5 exposes the read) |
| D-06 | Report-card hooks exported | 4 → public | Domain 4 freeze (additive) |
| D-07 | `useCustomAssessments` exported | 4 → public | Domain 4 freeze (additive) |
| D-08 | `exam_invigilators.submitted_at` consumer | 5 → 4 | Domain 5 start (direct read or RPC) |
| D-09 | Staff-to-teacher sub-role mapping | 0 ↔ 2 | **Resolved at Domain 0 freeze + Domain 2 Part 2.3 freeze** — `SUB_ROLES` catalog (0) + `staff_records` (2.3) + `user_roles.sub_role` (0) |
| D-10 | Supplementary enrolment write RPC | 6 → public | Domain 6 freeze (additive) |
| D-11 | Supplementary auto-enroll on term transition | 6 ← 1 | Domain 6 start (reads Domain 1 term lifecycle) |
| D-12 | Supplementary student self-access (needs D-03) | 6 → 2 | After D-03 resolves |
| D-13 | Finance read by Domain 10 analytics | 10 ← 7 | Domain 10 start (additive) |
| D-14 | Bursar sub-role in invite UI | 0 ↔ 7 | **Resolved at Domain 0 freeze** — invite UI carries `sub_role`; D-24 invariant preserved in seed |
| D-15 | Communication events emitted by 4/5/6/7 | 8 ← 4/5/6/7 | Domain 8 freeze; sources emit via coordinated minor bumps |
| D-16 | SMS/email/push provider | 8 → external | Domain 8 freeze (provider selection) |
| D-17 | Absence/fee/exam notification wiring | 8 ← 4/5/7 | Domain 8 freeze |
| D-18 | Combined finance+supplementary analytics view | 10 ← 6+7 | Domain 10 start |
| D-19 | Supplementary auto-enroll uses Domain 1 term event | 6 ← 1 | Same as D-11 |
| D-20 | Multi-domain attendance summary in student detail (people page) | 2 ← 5 + 7 + 6 + 4 | Domain 2 v1.2 maintenance; resolved when 4/5/6/7 all land |
| D-21 | Class channel auto-created on stream creation | 8 ← 1 | Domain 8 freeze |
| D-22 | Class channel membership sync on enrolment/guardian change | 8 ← 1/2 | Domain 8 freeze |
| D-23 | Family channel auto-created on guardian link | 8 ← 2 | Domain 8 freeze |
| D-24 | Bursar cannot confirm high-stakes payments without admin approval | 7 → 0 | **Resolved at Domain 0 freeze** — 0004 seed denies `finance.payment.confirm` to bursar; `verify_identity.sql` asserts |
| D-25 | `exam_snapshots.payload` read by Domain 10 analytics | 10 → 4 | Domain 10 start |
| D-26 | `attendance_snapshots.payload` read by Domain 10 | 10 → 5 | Domain 10 start |
| D-27 | Finance `termCollectionSummary` read by Domain 10 | 10 → 7 | Domain 10 start |
| D-28 | Supplementary `poolBreakdown` read by Domain 10 | 10 → 6 | Domain 10 start |
| D-29 | School settings read by Domain 7 (bank account future move) | 7 ← 11 | Domain 11 freeze |
| D-30 | School settings read by Domain 8 (channel defaults) | 8 ← 11 | Domain 11 freeze |
| D-31 | Identity user lookup/list APIs (`useUserLookup`, `useUsers`) and name resolution | all → 0 | **Resolved at Domain 0 freeze** — exported from `domains/identity/index.ts` |
| D-32 | `SUB_ROLES` constant consumed by Domain 2 staff create | 2 → 0 | **Resolved at Domain 0 freeze** |
| D-33 | `school_profile` table for branded documents and defaults | 7, 8, 11 → 0 | **Resolved at Domain 0 freeze** — `identity_get_school_profile` / `useSchoolProfile` |
| D-34 | JWT-minting impersonation upgrade | 0 internal | v1.1 (read-only preview ships in v1.0) |
| D-35 | Branded invitation email via Domain 8 provider | 8 → 0 | Domain 8 freeze (D-16) |
| D-36 | `is_exam_period(stream_id, date)` helper exported | 5 → 1 | **Resolved at Domain 1 freeze** — callable from any authenticated session |
| D-37 | `academic_term_events` pg_notify channel (term.closed, term.reopened) | 6/8 → 1 | **Resolved at Domain 1 freeze** — emit fired by close/reopen RPCs |
| D-38 | `academic_stream_events` pg_notify channel (stream.created/updated/deactivated/reactivated) | 8 → 1 | **Resolved at Domain 1 freeze** — emit fired by stream RPCs |
| D-39 | `promotion_log.student_id` FK | 1 → 2 | Domain 2 freeze (additive migration `0016`) — closes D-01 |
| D-40 | `useCurrentAcademicContext` hook for current year/term | all → 1 | **Resolved at Domain 1 freeze** |
| D-41 | `academic_is_school_day(date)` helper | 5 → 1 | **Resolved at Domain 1 freeze** |
| D-42 | `people_student_events` pg_notify channel | 8 → 2 | **Resolved at Domain 2 Part 2.1 freeze** |
| D-43 | `people_guardian_events` pg_notify channel | 8 → 2 | **Resolved at Domain 2 Part 2.2 freeze** |
| D-44 | `people_list_stream_roster(stream_id)` helper for slot contributions | 1 → 2 | **Resolved at Domain 2 Part 2.5 freeze** |
| D-45 | Student self-service portal UI (relies on `students.profile_id`) | 2 internal | v2.1.x |
| D-46 | Server-side PDF ID card via `render_pdf` job | 2 internal | v2.1.1 |
| D-47 | `people_staff_events` pg_notify channel | 3/10 → 2 | **Resolved at Domain 2 Part 2.3 freeze** |
| D-48 | `/imports/*` FastAPI router (preview, commit, batch) | 2 → backend | **Resolved at Domain 2 Part 2.4 freeze** |
| D-49 | `suzzie-springs-imports` storage bucket | 2 internal | **Resolved at Domain 2 Part 2.4 freeze** |
| D-50 | `people_import_student_row` RPC (per-row import) | 2 internal | **Resolved at Domain 2 Part 2.4 freeze** |
| D-51 | `commit_import` job handler | 2 → backend | **Resolved at Domain 2 Part 2.4 freeze** |
| D-52 | Promotion execution (fills Domain 1 stubs) | 1 → 2 | **Resolved at Domain 2 Part 2.5 freeze** |
| D-53 | `StudentRosterSection` slot contribution into `entity="stream"` | 1 ← 2 | **Resolved at Domain 2 Part 2.5 freeze** (Phase M proof) |

| D-56 | `teaching_events` pg_notify channel | 4/5/8 → 3 | **Resolved at Domain 3 Part 3.1 freeze** |
| D-54 | `teaching_allocations` read by Domain 4/5 for ownership | 4/5 → 3 | **Resolved at Domain 3 Part 3.2B freeze** |
| D-55 | `timetable_slots` read by Domain 4/5 for exam/register timing | 4/5 → 3 | **Resolved at Domain 3 Part 3.3B freeze** |
| D-57 | `teaching_list_subjects_for_stream` helper | 4/5 → 3 | **No longer needed at Domain 3 Part 3.2B** — `teaching_get_stream_allocation_summary` covers this |
| D-58 | `teaching_get_teacher_timetable` helper | 3 internal | **Resolved at Domain 3 Part 3.3B freeze** |
| D-59 | `teaching_profile_is_teaching` helper for user slot gating | 2 internal | **Resolved at Domain 3 Part 3.2B freeze** |
| D-60 | `substitute.created` / `substitute.deleted` events on `teaching_events` | 8 → 3 | **Resolved at Domain 3 Part 3.2B freeze** |
| D-61 | `timetable.published` / `timetable.draft_generated` events on `teaching_events` | 4/5/8 → 3 | **Resolved at Domain 3 Part 3.3A freeze** |
| D-62 | Guardian record ↔ accepted Identity account link for Domain 3 self timetable | 0 ↔ 2 → 3 | **Resolved at Domain 2 v1.1.2** — migration `0030` matches by contact email and requires Guardian role |
| D-63 | Teaching student/guardian home views use People-owned, self-scoped schedule context APIs rather than direct table reads | 3 → 2 | **Resolved at Domain 3 v1.0.1** — migration `0031` adds the Domain 2 RPCs |

| D-62 | `assessment_events` pg_notify channel | 5/8/10 → 4 | **Resolved at Domain 4 Part 4.1 freeze** |
| D-63 | `exam_snapshots.payload` read by Domain 10 analytics | 10 → 4 | Domain 4 Part 4.5 freeze |
| D-64 | Exam "exam week" indicator surface for Domain 5 | 5 → 4 | Domain 4 Part 4.2 freeze |
| D-65 | Custom (continuous) assessments deferred out of Domain 4 v1.0 | 4 internal | Deferred to v4.x |
| D-66 | `default_grade_scale_id` read by report card generator | 4 internal | Domain 4 Part 4.5 freeze |
| D-67 | Readiness evaluator extension (`assessment_register_exam_check`) | 5/8/10 → 4 | **Resolved at Domain 4 Part 4.2 freeze** |
| D-64 | Exam "exam week" indicator surface for Domain 5 | 5 → 4 | **Resolved at Domain 4 Part 4.2 freeze** |
| D-71 | `attendance_events` pg_notify channel | 8/10 → 5 | **Resolved at Domain 5 Part 5.1 freeze** |
| D-74 | Per-exam invigilator attendance deferred to v5.x | 5 internal | **Resolved at Domain 5 Part 5.1 freeze** (supersedes D-08 v1.0 intent) |
| D-04 | `is_exam_period()` in Domain 5 reads `exams` | 5 → 4 | **Resolved at Domain 5 Part 5.1 freeze** — `attendance_is_exam_week(date)` helper |
| D-05 | Report-card attendance summary read | 4 ← 5 | **Resolved at Domain 5 Part 5.3 freeze** — `attendance_get_student_summary` embedded in snapshot via Domain 4 v1.1 patch |
| D-75 | Report card attendance block (template) | 4 internal | **Resolved at Domain 5 Part 5.3 freeze** |
| D-26 | `attendance_snapshots.payload` read by Domain 10 | 10 → 5 | **Resolved at Domain 5 Part 5.4 freeze** |
| D-76 | `attendance.snapshot_published` event on `attendance_events` | 10 → 5 | **Resolved at Domain 5 Part 5.4 freeze** |

## Test fixture entries (T-series)

The v1 freeze docs flagged several RLS tests as "deferred — run once a
teacher account exists." Those fixtures must exist before the corresponding
domain can be signed off. This series tracks the fixtures themselves.

| ID | Fixture | Needed by | Resolves at |
|---|---|---|---|
| T-01 | Class teacher with a real stream and enrolments | Domain 5 tests 5.15; Domain 4 test 4.15; Domain 3 test 3.14; Domain 2 test 2.14 | After Domain 2 + Domain 3 land |
| T-02 | Subject teacher with an allocation | Domain 5 test 5.16; Domain 4 test 4.14 | After Domain 3 lands |
| T-03 | HOD with a review queue | Domain 4 test 4.16 | After Domain 4 lands |
| T-04 | Parent with a linked student | Domain 5 test 5.13; Domain 2 test 2.15; Domain 4 parent RLS test | After Domain 2 lands |
| T-05 | Student with self-access | Domain 5 test 5.14; Domain 4 student RLS test; Domain 6 student page | After Domain 2 lands and D-03 resolves |
| T-06 | Bursar with restricted finance permissions | Domain 7 test 7.11 | **Resolved at Domain 0 freeze** — bursar role seeded in 0004 without `finance.payment.confirm`; asserted in verify_identity |
| T-07 | Teacher with no finance access | Domain 7 test 7.10 | After Domain 7 lands |
| T-08 | Non-admin trying to self-promote | Domain 0 test 7 | **Resolved at Domain 0 freeze** — `assign_role` / `identity_assign_role` / `grant_permission` block self-target |
| T-09 | Real non-admin teacher seeing read-only academic views | Domain 1 test 2.10 | After Domain 1 + T-01 |
| T-10 | Baseline academic year + 3 terms + 4 streams + 1 class teacher (teacher1@springs.test) | Domain 1 walkthrough, Domain 2, 3, 5 dev/test | **Resolved at Domain 1 freeze** — see `supabase/seed/academic-fixture.sql` |
| T-10 | Baseline academic year + terms + streams + class teacher | Domain 1 walkthrough, Domains 2–7 dev/test | **Extended at Domain 2 Part 2.5 freeze** — 2026 year + Grade 2/3/4 streams + Grade 9 student for graduate path |
| T-05 | Student with self-access | Domain 5 test 5.14; Domain 4 student RLS test; Domain 6 student page | **Partially resolved at Domain 2 Part 2.1 freeze** — `student1@springs.test` fixture + `students.profile_id` linkage both live. Full resolution when Part 2.2 provides the guardian side of RLS testing. |

| T-04 | Parent with linked student | Domain 5 test 5.13; Domain 2 test 2.15; Domain 4 parent RLS test | **Resolved at Domain 2 Part 2.2 freeze** — `guardian1@springs.test` linked to Amara and Brian |

Fixtures live in `supabase/seed/test-fixtures.sql` and are applied only to
staging and test environments, never production.

## Update protocol

1. When a domain freeze doc is written, it references entries in this
   register by ID.
2. When a domain that resolves an entry lands, the entry is marked
   `Resolved at <commit>` in this document and the resolving domain's
   freeze doc.
3. No new dependency may be introduced without adding an entry here.
4. Every domain freeze must end with "Open entries for downstream domains:
   ..." listing the IDs that its freeze leaves for others.