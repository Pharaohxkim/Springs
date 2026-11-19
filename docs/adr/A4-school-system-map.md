# A4 — School System Map

Status: Accepted
Date: 2026-11-07
Related: A1, A2, A3, A6

## Purpose

This document is the conceptual core of the school as a system: the
entities, the relationships between them, the lifecycle states, and the
rules that must hold across all domains. Domain freeze docs reference
this document; conflicts with this document are bugs.

## Conceptual core

### School

One school per deployment. Everything is scoped to
`school_id = public.ssa_school_id()`. There is no multi-tenancy.

### Academic Year

A contiguous calendar range. At most one `is_current = true` at any time.
Owned by Domain 1.

### Term

A subdivision of an academic year with a lifecycle:
`draft → active → closed → archived`. At most one term with `status = 'active'`
at any time. Attendance, marks, invoices, and supplementary sessions
operate within an active or recent term. Term close is a
**cross-domain event** (see change propagation). Owned by Domain 1.

### Grade level

One of 12 slugs: `playgroup, pp1, pp2, g1…g9`. Sort order 0–11. Owned by
Domain 1.

### Stream

A concrete class within a grade level for a specific academic year
(`G7A`, `G7B`, `G5`). Every stream has zero or one class teacher at a time.
A stream belongs to exactly one academic year. Owned by Domain 1.

### Person

An individual represented by a `profile` (Domain 0) plus one or more
role-specific records:
- `student` (Domain 2) — a learner
- `guardian` (Domain 2) — a parent or caregiver
- `staff` (Domain 2) — a non-teaching staff member
- A teacher is a `profile` with `role = 'TCH'` and a `staff` row

The same `profile` can hold multiple assignments (parent + teacher); the
*active role* is a single server-enforced value used by RLS.

### Enrolment

A student's placement in a stream for a period. Exactly one active
enrolment per student at a time. Enrolments record `enrolled_on` /
`exited_on`, not `effective_from` / `effective_to` (this was corrected
across Domains 5, 6, and 7 in v1). Owned by Domain 2.

### Guardian link

A relationship between a student and a guardian profile
(`mother`, `father`, `guardian`, `other`). At most one primary guardian
per student. Owned by Domain 2.

### Allocation

A teacher's assignment to teach a subject in a stream for a term. Owned by
Domain 3. Allocation gates who can enter marks (Domain 4) and read some
attendance views (Domain 5).

### Timetable

A versioned schedule of `timetable_entries` (day, slot, stream, subject,
teacher). Exactly one published version per term. Owned by Domain 3.
Timetables can be amended; the published version is immutable; an amendment
creates a new version with `effective_from`. Exams scheduled against a
version store the `version_id` so historic exams don't drift.

### Exam

A formal assessment event covering one or more streams/subjects. Lifecycle:
`draft → scheduled → active → grading → edit_window → review → completed
→ published → archived`. Owned by Domain 4.

### Custom assessment

A non-exam assessment (CAT, project, homework) with its own lifecycle.
Owned by Domain 4.

### Register

The attendance record for one stream, one date, one session
(`morning` or `afternoon`). Lifecycle:
`open → submitted → locked` (with `reopened` as a transient state that
returns to `open`). Auto-locks at midnight EAT. Owned by Domain 5.

### Supplementary session

Attendance and billing for morning prep or Saturday tuition. Distinct from
attendance registers — its own ledger. Owned by Domain 6.

### Invoice

A fee demand for one student for one term. Lifecycle:
`draft → issued → partially_paid → paid → cancelled`. Owned by Domain 7.

### Payment

A settlement against one or more invoices. Includes M-Pesa, bank, cash.
Owned by Domain 7. Ledger entries are the source of truth;
invoice totals are a cache.

### Announcement

A message broadcast to an audience (school, grade, stream, role, or
profile). Owned by Domain 8.

### Channel

A persistent conversation (class, committee, DM). Owned by Domain 8.

## Domain dependency graph

Edge direction = "reads from, via barrel only."

    Domain 0 (Identity)        ← consumed by all
    Domain 1 (Academic)        ← consumed by 2, 3, 4, 5, 6, 7, 8, 9, 10
    Domain 2 (People)          ← consumed by 3, 4, 5, 6, 7, 8, 9, 10
    Domain 3 (Teaching)        ← consumed by 4, 5, 10
    Domain 4 (Assessment)      ← consumed by 5 (exam-period reads), 10
    Domain 5 (Attendance)      ← consumed by 4 (report card summary),
                                  6 (morning-register gate), 10
    Domain 6 (Supplementary)   ← consumed by 8 (reminders), 10
    Domain 7 (Finance)         ← consumed by 8 (reminders), 10
    Domain 8 (Communication)   ← consumed by 10
    Domain 9 (Operations)      ← consumed by 10
    Domain 10 (Analytics)      ← terminal
    Domain 11 (Settings)       ← read by 0, 1, 7, 8 for configuration

Domains never import each other's internals. Every cross-domain read uses
the target domain's `index.ts` barrel. Deep imports are a lint failure.

## Entity ownership matrix

Every table has exactly one owning domain. Only the owner may write. Others
may read only via the owner's barrel (client) or an explicitly registered
RPC (server).

| Table | Owner | Readers | Write path |
|---|---|---|---|
| profiles, school_profile, role tables | 0 | all | RPC |
| academic_years, terms, grade_levels, streams, calendar_events | 1 | 2,3,4,5,6,7,8,9,10 | RPC |
| students, student_stream_enrollments, student_guardians, staff, guardians | 2 | 3,4,5,6,7,8,9,10 | RPC |
| subjects, subject_band_mappings, period_slots, teacher_allocations, timetable_versions, timetable_entries | 3 | 4,5,10 | RPC |
| exams, exam_* tables, custom_assessments, report_cards, exam_snapshots | 4 | 5,10 | RPC |
| attendance_registers, attendance_records, attendance_aggregates, attendance_audit, attendance_snapshots | 5 | 4,6,10 | RPC |
| supplementary_* (21 tables) | 6 | 8,10 | RPC |
| finance_* (14 tables) | 7 | 8,10 | RPC |
| communication_* (13+ tables) | 8 | 10 | RPC |
| operations_* | 9 | 10 | RPC |
| analytics_* (dashboards, caches) | 10 | — | RPC |
| settings_* | 11 | 0,1,7,8 | RPC |

RPCs are the only write path for domain tables. Direct client INSERT/UPDATE/
DELETE is blocked by RLS for every domain table, without exception.

## Documented cross-domain read exceptions

Some reads bypass the barrel because the data is a low-level id
resolution (e.g. student name lookup). These are audited and listed here.
Every exception has a migration plan.

| Read | From → To | Why | Migration plan |
|---|---|---|---|
| `students` (name resolution) | 5, 6, 7 → 2 | Joining for display | Migrate to `useStudentMetaByIds` once Domain 2 exposes it |
| `student_stream_enrollments` (roster) | 5, 7 → 2 | Grade roster composition | Migrate to Domain 2 read RPC |
| `school_calendar_events` (closure detection) | 6 → 1 | Saturday closure check | None — invisible to TS, in SQL only |
| `exams`, `exam_classes` (exam-period detection) | 5 → 4 | Register variant | None — invisible to TS, in SQL only |

No other exceptions are permitted. A new exception requires a contract
revision to both domains.

## Change propagation table

When X happens, Y must happen. This is the "how does one thing affect
another" contract. Every entry has a defined owner.

| Event | Owner | Triggers | Downstreams |
|---|---|---|---|
| **Term closes** | 1 | `close_term` RPC | 4 (block new exams), 5 (block new registers, allow submit), 6 (block new sessions), 7 (block new invoices), readiness slices update |
| **Term activates** | 1 | `activate_term` RPC | 3 (timetable eligible), 4 (exams eligible), 5 (registers eligible), 6 (sessions eligible), 7 (invoices eligible) |
| **Stream created** | 1 | `create_stream` RPC | 8 (class channel created), 3 (allocation possible), 5 (register-able) |
| **Class teacher assigned** | 1 | `assign_class_teacher` RPC | 8 (channel membership sync), 5 (register ownership), 4 (marks-read for stream) |
| **Student enrolled** | 2 | `create_student` / `transfer_stream` RPC | 5 (register roster), 6 (session roster), 7 (invoice generation), 8 (channel membership) |
| **Student exits** | 2 | `change_student_status` RPC | 5 (register roster excludes), 6 (session roster excludes), 7 (invoice for term still due), 8 (channel membership removed) |
| **Guardian linked** | 2 | `link_guardian` RPC | 8 (family channel membership), 5 (parent read RLS), 4 (parent read), 7 (parent read) |
| **Register submitted** | 5 | `submit_attendance_register` RPC | 5 (aggregate recompute), readiness slices, (later) 8 (absence events) |
| **Register locked** (auto or manual) | 5 | `lock_stale_attendance_registers` | — (terminal state) |
| **Exam published** | 4 | `publish_exam` RPC | 4 (snapshot written), 8 (results event), 10 (analytics refresh) |
| **Exam snapshot published** | 4 | `publish_exam` (same as above) | — |
| **Attendance snapshot published** | 5 | `publish_term_attendance_snapshot` RPC | 4 (report card reads), 10 (analytics) |
| **Supplementary session opened** | 6 | `open_supplementary_session` RPC | 6 (charges posted on attendance change) |
| **Supplementary payment confirmed** | 6 | `confirm_supplementary_payment` RPC | 6 (pool credited, receipt issued), 8 (reminder resolution), 10 (analytics) |
| **Finance invoice issued** | 7 | `generate_student_invoice` / `generate_term_invoices` RPC | 8 (fee reminder eligible), 10 (analytics) |
| **Finance payment confirmed** | 7 | `record_finance_payment` / `confirm_finance_payment` RPC | 7 (ledger entry, receipt), 8 (reminder resolution), 10 (collection metrics) |
| **Finance rollover executed** | 7 | `rollover_finance_balances` RPC | 7 (previous_balance entries), 10 (analytics) |
| **Announcement sent** | 8 | `send_communication_announcement` RPC | 8 (deliveries written), 8 (realtime to audience) |
| **Message sent** | 8 | `send_communication_message` RPC | 8 (realtime), 8 (unread counts) |
| **Promotion executed** | 1 | `promote_to_next_year` RPC | 2 (enrolments updated for new year), 3 (allocations reset), 5 (registers for new year eligible), 7 (invoice cycle for new year) |

### Rules

1. Every entry has a single owning domain. Downstream effects are **not**
   the owner's responsibility to execute; they are the downstream's
   responsibility to *reconcile* via realtime subscription, polling, or an
   explicit event.
2. Cross-domain writes never happen directly. If a downstream domain needs
   to react, it either (a) subscribes to a realtime broadcast on the source
   domain's tables, or (b) is triggered by the source domain calling the
   downstream's RPC via the server-side `emit_<domain>_event` pattern
   (introduced when Domain 8 lands).
3. Today (before Domain 8), downstream reconciliation is via realtime
   subscription on the source domain's tables. The client reads through the
   source domain's barrel and re-derives.

## Lifecycle diagrams

### Term

    draft ──activate──▶ active ──close──▶ closed ──archive──▶ archived
                                            │
                                            └──reopen (requires reason)──▶ active

Closing a term is idempotent. Reopening requires `academic.term.manage`
and a reason; it is audited and it re-enables writes for all domains that
gate on `status = 'active'`.

### Enrolment

    none ──enroll──▶ active ──transfer──▶ active (new stream)
                        │
                        └──exit (status change)──▶ exited

A student can have at most one active enrolment. Transfer is atomic.

### Register

    open ──submit──▶ submitted ──midnight──▶ locked
      │                                       │
      └──reopen (requires reason, grace_days)┘

`reopened` is a transient sub-state; the persistent state is `open` with
`reopened_at` and `reopened_by` set.

### Invoice

    draft ──issue──▶ issued ──partial payment──▶ partially_paid
                       │
                       ├──full payment──▶ paid
                       └──cancel (if no confirmed payments)──▶ cancelled

### Exam

    draft ──schedule──▶ scheduled ──open──▶ active ──close──▶ grading
      │                                                         │
      └──delete (if draft)                                      ├──open edit window──▶ edit_window
                                                                └──submit for review──▶ review
                                                                                            │
                                                                                            ├──publish──▶ published
                                                                                            └──archive──▶ archived

### Exam snapshot

    none ──publish_exam──▶ snapshot v1
    (immutable; a re-publish is not permitted; corrections are a new version
     only if a contract revision permits — currently not)

## Cross-domain invariants

These must hold at all times. A test must exist for each.

1. **At most one active term.** Enforced by unique partial index.
2. **At most one current academic year.** Enforced by unique partial index.
3. **At most one active enrolment per student.** Enforced by unique partial index.
4. **At most one primary guardian per student.** Enforced by unique partial index.
5. **At most one published timetable version per term.** Enforced by unique partial index.
6. **At most one published exam snapshot per exam.** Enforced by unique partial index.
7. **Every register has a valid (stream, date, session) unique tuple.** Enforced by unique index.
8. **Every record has a valid (register, student) unique tuple.** Enforced by unique index.
9. **Every finance ledger entry signs consistently** (positive = charge,
   negative = credit). Enforced by CHECK.
10. **Every payment confirmed has a receipt.** Enforced by RPC transaction.
11. **Every supplementary payment confirmed has a receipt.** Enforced by RPC.
12. **Every register submitted recomputes the aggregate in the same transaction.**
13. **Every invoice issued has a number matching `SSA-INV-YYYY-NNNN`.**
14. **Every receipt issued has a number matching `SSA-RCP-YYYY-NNNN`.**
15. **Every split drains the pool by `pool_amount_at_split`.** Enforced by RPC.
16. **Every snapshot payload is immutable once written.** RLS write denial.
17. **No client writes domain tables directly.** RLS deny on INSERT/UPDATE/DELETE for all domain tables except read-only access.

If a new domain adds a new invariant, it must be added to this list.

## Domain numbering

| Number | Domain | Owner of |
|---|---|---|
| 0 | Identity & Access | profiles, roles, permissions, sessions, audit |
| 1 | Academic Structure & Calendar | years, terms, grades, streams, calendar |
| 2 | People | students, guardians, staff, enrolments |
| 3 | Teaching | subjects, allocations, timetable |
| 4 | Assessment & Exams | exams, marks, report cards, snapshots |
| 5 | Attendance | registers, records, aggregates, snapshots |
| 6 | Supplementary & Activities | prep/tuition sessions, ledgers, activities |
| 7 | Finance & Fee Management | invoices, payments, receipts, ledgers |
| 8 | Communication | announcements, channels, messages, DMs |
| 9 | Operations | assets, library, stock |
| 10 | Analytics | dashboards, cross-domain reports |
| 11 | Settings | school profile, branding, cross-domain config |

Note: this reflects the v2+ roadmap where Supplementary was delivered as
Domain 6 and Finance shifted to Domain 7. The v1 freeze docs used the older
numbering; A4 supersedes those labels for all new work.