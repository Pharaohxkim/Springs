# Domain 2 — People — FROZEN

**Status:** Frozen at **v2.0.0**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

## What this means

Every file under `src/domains/people/` and the two migrations
(`0002a_domain0_addendum.sql`, `0003_people.sql`) are now locked.

No changes are permitted except:

1. **Bug fixes** that restore behaviour to what the contract already specifies.
2. **Additive exports** on `index.ts` (new hooks, new badges) — a minor version bump.
3. **Non-breaking schema additions** — new nullable columns, new indexes. Minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming a status, altering the opening-balance
rule, changing the CSV column contract, or changing the immutable-field set —
requires:

1. A written revision to the Domain 2 contract.
2. A version bump to 2.0.0.
3. A migration path for existing data.
4. An audit of every downstream domain that imports from `@/domains/people`.

## Verified invariants

- [x] All 6 tables present, RLS enabled
- [x] All 7 enums present with exact value sets
- [x] All 7 CHECK constraints present on `students`, `student_stream_enrollments`, `staff`
- [x] All 7 triggers present (touch, immutability, audit, guardian validation, stream validation)
- [x] All 14 RPCs present, plus 3 helpers (`can_access_student`, `_generate_admission_number`, `next_springs_id`)
- [x] At most one active enrolment per student
- [x] At most one primary guardian per student
- [x] No dangling enrolments
- [x] Every `springs_id` matches the STD format
- [x] Every guardian link points at an active PRT profile
- [x] `next_springs_id` produces well-formed IDs for all 5 roles
- [x] RLS Test 2.1: anonymous sees 0 students
- [x] RLS Test 2.2: anonymous cannot call `create_student`
- [x] RLS Test 2.3: non-admin cannot call `create_student`
- [x] RLS Test 2.4: non-admin cannot direct-insert into `students`
- [x] RLS Test 2.5: non-admin cannot direct-insert into `student_guardians`
- [x] RLS Test 2.6: non-admin cannot direct-insert into `student_stream_enrollments`
- [x] RLS Test 2.7: no INSERT policy on `student_status_history`
- [x] RLS Test 2.8: immutable-fields trigger blocks `enrollment_type` change
- [x] RLS Test 2.9: new admissions cannot have an opening balance
- [x] RLS Test 2.10: last-guardian guard fires
- [x] RLS Test 2.11: `can_access_student` returns false for unknown callers
- [x] RLS Test 2.12: non-admin cannot call `change_student_status`
- [x] RLS Test 2.13: non-admin cannot call `create_staff_profile`
- [ ] RLS Test 2.14 (deferred): class teacher sees only their streams — run once a class teacher exists
- [ ] RLS Test 2.15 (deferred): guardian sees only own children — run once a real parent account exists
- [x] Boundary audit: no deep cross-domain imports
- [x] Boundary audit: no Domain 2 dependency in Domains 0 or 1
- [x] Boundary audit: Domain 2 → siblings via barrel only
- [x] Boundary audit: no engine leakage
- [x] Boundary audit: no shell-page imports
- [x] Boundary audit: no raw HTTP

## Public API (v1.2.0)

Full list in `src/domains/people/index.ts`. Summary:

**Types:** `Student`, `StudentStatus`, `EnrollmentType`, `GenderType`, `GuardianRelationship`, `GuardianLink`, `GuardianLinkWithProfile`, `StudentEnrollment`, `StreamEnrollmentStatus`, `ActiveEnrollment`, `Staff`, `StaffWithProfile`, and every DTO (`CreateStudentInput`, `CreateStudentResult`, `BulkImportResult`, `BulkImportBatch`, `TransferStreamInput`, `ChangeStatusInput`, `LinkGuardianInput`, `CreateStaffInput`) and composite read shape (`StudentListRow`, `StudentDetail`, `StatusHistoryEntry`).

**Hooks:** `useStudent`, `useStudentBySpringsId`, `useStudents`, `useGuardians`, `useStaff`, `useStaffMember`, `useMyStudents`.

`resolvePeopleBreadcrumb` is also exported for route label resolution. The v1.1.0 student lookup resolves the signed-in learner by their Springs ID through the People API; consumers must not query the students table directly.

**Components:** `StudentCard`, `StudentListRow` (supports optional term-fee and attendance summaries and fee actions), `StudentStatusBadge`, `EnrollmentTypeBadge`, `GuardianCard`, `StaffCard`.

**Rules:** `validateAdmissionForm`, `parseCsvRow`, `ADMISSION_CSV_HEADERS`, `canTransitionStudentStatus`, `availableStatusTargets`, `generateAdmissionNumber`, `isValidAdmissionNumber`, `parseAdmissionNumber`, `ADMISSION_NUMBER_PATTERN`, `formatCsvTemplate`, `CSV_TEMPLATE_FILENAME`, `CSV_SAMPLE_ROW`.

**Version:** `PEOPLE_DOMAIN_VERSION = '1.2.0'`.

### v1.2.0 maintenance note

The learner directory composes current-term attendance aggregates and Finance
ledger entries through their public APIs. Learner rows display separate
admission, class, status, fee, and attendance information on desktop, with a
compact mobile layout. Directory filters include grade, stream, status,
outstanding term fees, and unexcused absences. Permission-gated actions link
to profile editing, transfer/status controls, attendance summaries, fee
statements, and payment entry. The learner detail overview also composes fee
balance, attendance, supplementary enrollment, and eligible published
assessment summaries with retryable failures. Domain-specific data remains
owned by its originating domain. Teacher staff profiles consume Teaching's
public workload summary to show current-term classes, subjects, and weekly
lesson load, stream timetables, and account/staff status without duplicating
allocation data. Caregiver child cards link to each child’s available portal
views, whose context headers identify the active child and link back to the
child selector.

## What Domain 3 (Teaching) inherits

- Every student stream placement lives in `student_stream_enrollments`. Domain 3 timetables reference `streams.id`, not students directly — one timetable per stream per year.
- A student's active enrolment is the single source of "which stream are they in?" Use `getActiveEnrollment` or `useStudent().detail.active_enrollment`.
- `useMyStudents()` gives a class teacher their roster without needing Domain 3.
- Guardian accounts are `profiles` rows with `role = 'PRT'`. Domain 7 (Communication) matches on this.
- Staff HR data lives in `staff`. Domain 3 needs teacher IDs from `staff.id` (which equals `profiles.id`).
- Domain 3 must NOT add students to streams. It reads the enrolment table and joins.

## Deferred to Domain 2 v1.1

Two known gaps are documented but not closed:

1. **`LinkGuardianDialog`'s `availableGuardians` prop is always `[]`.** There is no read that lists PRT profiles for linking. A `searchGuardians(query)` read must be added before the link flow is usable.
2. **No bulk-update or bulk-transfer for students.** The single-add and CSV-import paths are complete; editing already-admitted learners is one at a time.

Neither blocks Domain 3. Both must be closed before Domain 6 (Finance) or Domain 7 (Communication) can rely on the guardian-link flow.

## Downstream consumers of this domain

| Domain | What it imports | Introduced in |
|---|---|---|
| (none yet) | — | — |

## Revision history

| Version | Date | Change | Author |
|---|---|---|---|
| 1.0.0 | [DATE] | Initial freeze | [NAME] |
| 1.1.0 | 2026-10-20 | Added cached student lookup by Springs ID and the public people breadcrumb resolver | Copilot |
| 2.0.0 | 2026-10-22 | Student, guardian, and staff avatars use the shared deterministic geometric fallback; student data and permissions are unchanged. | Copilot |