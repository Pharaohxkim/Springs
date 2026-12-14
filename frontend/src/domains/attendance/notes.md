# Domain 5 — Attendance & Registers: design gate

Read this as the contract, not the code. Same discipline as Domains 2, 3, 4: lock the model, then ship in parts.

Two dependencies shifted since the HANDOFF was written. Domain 4 shipped first, so `is_exam_period()` now has real exam state to read (D-04 resolves here). And Domain 4's report card template does not include attendance — D-05 resolves by Domain 5 exposing the read **plus** a small Domain 4 v1.1 patch to embed the attendance block. Flagging both now so nothing is silently skipped.

---

## 1. Scope

**In scope (v1.0):**
- Daily class registers — one per (stream × school day)
- Class teacher entry workflow — open, mark, submit
- Admin/deputy reopen with reason
- Per-student term summaries with attendance percentages
- Term snapshots frozen on publish, consumed by Domain 4 report cards and Domain 10 analytics
- Guardian view of their children's attendance
- Class teacher and admin home primary sections
- Slot contributions on student, stream, and term detail pages
- Offline mark entry (per A3 `routine` for marks, `elevated` for submit)

**Explicitly out of scope for v1.0:**
- **Per-period attendance** — some schools track attendance per class period. Kenyan day schools run daily. v5.x if needed.
- **Per-exam attendance** (invigilator-based) — deferred. D-08 resolves here as "not implemented; exam attendance handled separately in v5.x." Domain 5 records that D-08 was scoped out.
- **Morning/afternoon session split** — daily register only. v5.x if needed.
- **Half-day tracking** — absence is whole-day. Half-day is v5.x.
- **Biometric / QR check-in** — manual register only. Hardware integrations are out of scope.
- **Automated absence notification** — Domain 5 emits the event on register submit. Domain 8 dispatches notifications. No direct SMS/email from Domain 5.
- **Attendance appeals workflow** — guardians can't formally dispute a mark. Corrections go through admin reopen. v5.x.
- **Time-of-arrival tracking** — late students are marked "late," not timestamped. v5.x.

---

## 2. Roles (brief)

| Role | What they do |
|---|---|
| **Class teacher** | Opens today's register for their stream, marks statuses, submits. Their primary job. |
| **Deputy** | Oversees — dashboard of unopened/unsubmitted registers, can reopen submitted registers with reason. |
| **Principal / super_admin** | Same as deputy, plus publishes term snapshots. |
| **Subject teacher** | Read-only access to registers of streams they teach (context). Cannot open/save/submit. |
| **Guardian** | Views their children's per-day statuses and term summary. Cannot mark. |
| **Student** | Views own attendance record (read-only, from snapshot). |
| **Bursar** | Read-only for fee context — per-student aggregate. |
| **Staff** | No access. |

Stream scope is enforced by `identity_get_my_scope().stream_ids` (class teacher's stream comes through). RPCs guard with permission + scope check.

---

## 3. Schema

Four tables + one singleton settings table.

### 3.1 `attendance_registers`

```sql
create table attendance_registers (
  id              uuid pk default gen_random_uuid(),
  school_id       uuid default ssa_school_id(),
  stream_id       uuid not null fk academic_streams on delete restrict,
  register_date   date not null,
  status          text check (status in ('in_progress','submitted','reopened')),
  term_id         uuid not null fk academic_terms on delete restrict,
  opened_at       timestamptz default now(),
  opened_by       uuid fk auth.users,
  submitted_at    timestamptz,
  submitted_by    uuid fk auth.users,
  reopened_at     timestamptz,
  reopened_by     uuid fk auth.users,
  reopen_reason   text,
  last_marked_at  timestamptz,
  marked_count    int default 0,
  notes           text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),
  unique (stream_id, register_date)
);
```

`status` states:
- `in_progress` — being marked (or not yet marked)
- `submitted` — locked, contributes to aggregates
- `reopened` — was submitted, reopened for editing

`marked_count` is denormalized for the admin dashboard (how many students have marks).

### 3.2 `attendance_marks`

```sql
create table attendance_marks (
  id           uuid pk default gen_random_uuid(),
  school_id    uuid default ssa_school_id(),
  register_id  uuid not null fk attendance_registers on delete cascade,
  student_id   uuid not null fk students on delete cascade,
  status       text check (status in ('present','absent','late')),
  reason       text,
  marked_by    uuid fk auth.users,
  marked_at    timestamptz default now(),
  created_at   timestamptz default now(),
  updated_at   timestamptz default now(),
  unique (register_id, student_id)
);
```

Three statuses only: `present`, `absent`, `late`. `absent` has an optional free-text `reason` (informational only — doesn't change percentage). Discussion of "excused" is in open questions.

No `excused` status in v1.0. If a school wants medical absence exclusion from the percentage, we add in v5.x.

### 3.3 `attendance_snapshots`

```sql
create table attendance_snapshots (
  id                  uuid pk default gen_random_uuid(),
  school_id           uuid default ssa_school_id(),
  term_id             uuid not null fk academic_terms on delete restrict,
  student_id          uuid not null fk students on delete cascade,
  stream_id           uuid not null fk academic_streams on delete restrict,
  version_number      int not null,
  present_days        int not null default 0,
  absent_days         int not null default 0,
  late_days           int not null default 0,
  total_school_days   int not null default 0,
  percentage          numeric(5,2),
  payload             jsonb default '{}',
  published_at        timestamptz default now(),
  published_by        uuid fk auth.users,
  created_at          timestamptz default now(),
  unique (term_id, student_id, version_number)
);
```

`payload` contains per-month breakdown, per-term daily trail, reason counts — the full frozen dataset Domain 10 reads.

`total_school_days` counts days the student was actually enrolled (from `student_stream_history`), not all term days. Handles mid-term transfers.

### 3.4 `attendance_audit_batches`

```sql
create table attendance_audit_batches (
  id                    uuid pk default gen_random_uuid(),
  school_id             uuid default ssa_school_id(),
  register_id           uuid not null fk attendance_registers on delete cascade,
  marker_profile_id     uuid fk auth.users,
  session_id            uuid not null,
  session_started_at    timestamptz default now(),
  session_ended_at      timestamptz,
  changed_count         int default 0,
  changes               jsonb default '[]',
  submitted             boolean default false,
  created_at            timestamptz default now(),
  unique (register_id, marker_profile_id, session_id)
);
```

Same pattern as exam mark entry — one row per session, appended on each save.

### 3.5 `attendance_settings`

```sql
create table attendance_settings (
  id                        smallint pk default 1 check (id = 1),
  school_id                 uuid default ssa_school_id(),
  allow_retroactive_days    int not null default 7,
  require_reason_for_absent boolean not null default false,
  auto_submit_after_days    int,  -- null = manual only
  created_at                timestamptz default now(),
  updated_at                timestamptz default now()
);
```

`allow_retroactive_days` — how far back class teacher can open a register without admin override. Default 7.

`require_reason_for_absent` — if true, `absent` requires `reason`. Default false.

`auto_submit_after_days` — if set, registers in_progress auto-submit after N days. Default null (manual). Probably keep null in v1.0 to avoid surprises.

---

## 4. Permissions

**Existing catalog** (no new permissions needed):
- `attendance.register.read` — view registers
- `attendance.register.open` — open a register
- `attendance.register.save` — mark students
- `attendance.register.submit` — submit
- `attendance.register.reopen` — reopen submitted
- `attendance.aggregate.read` — read aggregates
- `attendance.snapshot.read` — read snapshots
- `attendance.snapshot.publish` — publish snapshots
- `attendance.audit.read` — read audit trail

**Current seed grants** (from migration 0004):
- **Principal**: all attendance permissions
- **Deputy**: all attendance permissions
- **Class teacher**: `.read`, `.open`, `.save`, `.submit`, `.aggregate.read`
- **Subject teacher**: `.read`, `.aggregate.read`
- **Guardian**: `.aggregate.read`, `.snapshot.read`
- **Student**: `.aggregate.read`
- **Bursar**: none (add `attendance.aggregate.read` in Domain 5's migration for fee context)

**New role additions in Domain 5's migration `0034_attendance_grants.sql`:**
- Bursar: `attendance.aggregate.read`

That's the only grant change. Everything else already seeded correctly.

**Scope enforcement** — permission is the *what*. Class-teacher-of-stream is the *who*. Every RPC uses `identity_get_my_scope()` to check `stream_ids`. Class teacher opens only their stream. Admin/principal/deputy bypass via `is_admin`.

---

## 5. Register workflow state machine

```
(no row) → in_progress → submitted → reopened → submitted
                ↑                         │
                └─────────────────────────┘
```

| Transition | Trigger | Who | Guards |
|---|---|---|---|
| (none) → `in_progress` | Open register for date | Class teacher + `.open` + stream in scope OR admin | School day; within retroactive window; not already submitted |
| `in_progress` → `submitted` | Submit for audit lock | Class teacher + `.submit` + stream in scope OR admin | All roster students marked; no blanks |
| `submitted` → `reopened` | Reopen for correction | `.reopen` (admin/deputy/principal) | Reason ≥ 10 chars |
| `reopened` → `submitted` | Re-submit after edit | Same as submit | Same as submit |
| `in_progress` (stale) | Auto-submit | System (if `auto_submit_after_days` set) | Not enabled in v1.0 |

No hard delete. Registers are records.

Roster is **computed dynamically** at mark time and at submit validation — from `student_stream_history` where `started_on <= register_date AND (ended_on IS NULL OR ended_on >= register_date)`. This handles mid-term transfers correctly and doesn't require a roster snapshot per register.

---

## 6. RPC surface

All `security definer`, `has_permission` guarded, scope-checked.

**Registers (read/write):**
- `attendance_list_registers(stream_id?, from_date?, to_date?, status?)` — admin dashboard
- `attendance_get_register(stream_id, date)` — full register with roster, marks, context (school day, exam period, term)
- `attendance_open_register(stream_id, date)` — creates register row; returns full data
- `attendance_save_marks_batch(register_id, session_id, marks jsonb)` — batch save with audit
- `attendance_submit_register(register_id)` — validates roster completeness, locks
- `attendance_reopen_register(register_id, reason)` — requires reason ≥ 10 chars
- `attendance_get_my_today()` — shortcut for class teacher's own stream register status

**Aggregates (read):**
- `attendance_get_student_summary(student_id, term_id)` — single student term summary
- `attendance_get_stream_summary(stream_id, term_id)` — per-student aggregates for stream
- `attendance_get_my_children_attendance()` — guardian's children

**Snapshots:**
- `attendance_publish_term_snapshot(term_id)` — builds snapshots for all students, version increments
- `attendance_list_snapshots(term_id)` — list snapshot versions for term
- `attendance_get_snapshot(student_id, term_id)` — read frozen snapshot

**Audit:**
- `attendance_list_audit(register_id)` — audit batches

14 RPCs. Reasonable.

---

## 7. UI design

### 7.1 Class teacher home primary section

```
┌──────────────────────────────────────────────┐
│ Attendance                                    │
│                                               │
│ Today — Wednesday, Dec 2                      │
│ Grade 5 · A                          [Open]   │
│                                               │
│ This week: 3 of 3 registers submitted         │
│ Term attendance: 94.2%                        │
│                                               │
│ [View my registers]                           │
└──────────────────────────────────────────────┘
```

If today's register not opened → prominent "Open today's register" CTA.
If opened → "Continue" CTA.
If submitted → "Submitted ✓" + link to view.
If weekend/holiday → "No school today."

### 7.2 Register entry page — `/attendance/register/:streamId/:date`

Desktop:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Home / Attendance / Registers / Grade 5 · A / Wed, Dec 2                     │
│                                                                              │
│ Grade 5 · A · Wednesday, 2 December 2025                                     │
│ Term 1 · Day 45 of 90                            [In progress] [Submit]     │
│                                                                              │
│ ⚠ 3 absences today — you can add reasons                                     │
│                                                                              │
│  [Mark all present]  [Clear all]   Comments: [Show]   32 of 40 marked       │
│                                                                              │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ #    Adm     Name              Status                    Comment       │  │
│  │ ──── ─────── ──────────────── ──────────────────────── ────────────   │  │
│  │ 001  SSA-1   Amara Njoroge    [P✓] [A] [L]              [_____]      │  │
│  │ 002  SSA-2   Brian Omondi     [P] [A✓] [L]    Medical   [_____]      │  │
│  │ 003  SSA-3   Cynthia W.        —                        [_____]      │  │
│  │ 004  SSA-4   David Mwangi     [P] [A] [L✓]              [_____]      │  │
│  │ ...                                                                   │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│ Auto-save every 2s · Shortcuts: P present · A absent · L late · ? help      │
└─────────────────────────────────────────────────────────────────────────────┘
```

Status buttons toggle. Press `p`/`a`/`l` on a focused row to set that status. `↓`/`↑` navigate. `Enter` sets present and advances.

Mobile:

```
┌───────────────────────────────────┐
│ ← Grade 5 · A                     │
│   Wed, 2 Dec 2025                 │
├───────────────────────────────────┤
│ [Mark all present]   32/40 marked │
├───────────────────────────────────┤
│ ┌───────────────────────────────┐ │
│ │ 001 Amara Njoroge             │ │
│ │ [P✓] [A] [L]                  │ │
│ └───────────────────────────────┘ │
│ ┌───────────────────────────────┐ │
│ │ 002 Brian Omondi              │ │
│ │ [P] [A✓] [L]  Medical         │ │
│ └───────────────────────────────┘ │
│ ...                               │
├───────────────────────────────────┤
│ [Submit]                          │
└───────────────────────────────────┘
```

Big tap targets, one-tap toggle.

### 7.3 Register list (admin/deputy) — `/attendance`

Overview: today's registers status across all streams. Filter by date, stream, status. Color-coded cells showing "not opened / in progress / submitted". Bulk view of unsubmitted registers. Click-through to individual register.

### 7.4 Student attendance page — `/attendance/students/:studentId`

Per-month breakdown table, term percentage, calendar heatmap of present/absent/late days. Filter by term.

### 7.5 Snapshot page — `/attendance/snapshots/:termId`

Admin view. "Publish term snapshot" button. Overview of present/absent/late totals. Per-student table with percentages. Version history.

---

## 8. Cross-domain contracts

### Consumes

- **Domain 1** `academic_streams`, `academic_grades`, `academic_terms`, `academic_years`, `academic_is_school_day(date)`
- **Domain 2** `students`, `student_stream_history`
- **Domain 3** `teaching_allocations` (for the class teacher's stream resolution — actually, use `academic_streams.class_teacher_id` from Domain 1)
- **Domain 4** `exams` (for `is_exam_period` informational flag)
- **Phase N** `identity_get_my_scope()`

### Emits (pg_notify channel `attendance_events`)

- `attendance.register_opened` — `{register_id, stream_id, date}`
- `attendance.register_submitted` — `{register_id, stream_id, date, absentees: [{student_id, reason}], late: [...], present_count}`
- `attendance.register_reopened` — `{register_id, stream_id, date, reason}`
- `attendance.snapshot_published` — `{term_id, version_number, student_count}`

Domain 8 subscribes to `register_submitted` (absence notification to guardians — D-17). Domain 10 consumes `snapshot_published` (analytics refresh).

### Exposes for other domains

- `attendance_get_student_summary(student_id, term_id)` — **D-05** — Domain 4 v1.1 patch will call this during snapshot build
- `attendance_is_exam_period(stream_id, date)` — **D-04** — helper wrapping `assessment_get_current_exam` + date check
- `attendance_snapshots.payload` — **D-26** — read by Domain 10

### D-04 resolution

Domain 5 ships `attendance_get_register(stream_id, date)` which internally calls Domain 4's exam state and returns `is_exam_period: boolean` in the response. No separate RPC — just included in the register context.

### D-05 resolution (requires Domain 4 v1.1 patch)

Domain 5 ships `attendance_get_student_summary`. A small Domain 4 v1.1 patch:
1. During publish, for each student, call this RPC
2. Include `attendance_summary` in the snapshot `students[]` payload
3. Update `report_card.html` to render attendance block

This patch is delivered alongside Domain 5.3 or 5.4. Documented in Domain 5's freeze as resolving D-05.

### D-08 resolution

Domain 5 does not consume `exam_invigilators.submitted_at` in v1.0. Per-exam attendance is out of scope. D-08 marked as **deferred to v5.x** in Domain 5 freeze.

### D-20 resolution

Domain 5 contributes a slot on student detail showing attendance summary. Combined with Domains 4, 6, 7 slots, D-20 fully resolves at Domain 7's freeze.

### A6 additions at Domain 5 freeze

- `D-71` — `attendance_events` pg_notify channel — 8/10 → 5
- `D-72` — `attendance_get_student_summary` read by Domain 4 (report cards) — 4 ← 5 (resolves D-05)
- `D-73` — `attendance_snapshots.payload` read by Domain 10 — 10 ← 5 (resolves D-26)
- `D-74` — Per-exam invigilator attendance — deferred to v5.x (supersedes D-08's v1.0 intent)

---

## 9. Slot contributions

| Entity | Section | Component | Order | Permission |
|---|---|---|---|---|
| `student` | `attendance` | `StudentAttendanceSlotSection` | 170 | `attendance.aggregate.read` |
| `stream` | `attendance` | `StreamAttendanceSlotSection` | 170 | `attendance.aggregate.read` |
| `term` | `attendance` | `TermAttendanceSlotSection` | 170 | `attendance.aggregate.read` |

Student slot shows: current term percentage, present/absent/late counts, mini-calendar for last 14 days. Links to full `/attendance/students/:id`.

Stream slot shows: today's register status + this-term average attendance percentage.

Term slot shows: term-wide attendance stats, links to snapshot page.

---

## 10. Home primary sections

| Scope | Section | Component |
|---|---|---|
| `class_teacher` | Register today + week + term summary | `ClassTeacherAttendanceHomeSection` |
| `admin` | Today's registers status overview | `AdminAttendanceHomeSection` |
| `guardian` | Children's attendance summary | `GuardianAttendanceHomeSection` |
| `student` | Own term summary | `StudentAttendanceHomeSection` |

Deputy gets admin section (scope admin). Bursar gets no section (permission scope).

---

## 11. Delivery split

Four parts, following the pattern.

**Part 5.1 — Foundation.** Migration `0034`: schema, RPCs (list, get, open, seed). Permissions (bursar grant). Verify script. Minimal admin register list at `/attendance`. No mark entry yet.

**Part 5.2 — Register entry UI.** The mark entry page (desktop + mobile), bulk actions, keyboard nav, absent reason, submit flow, reopen flow. This is 40% of the domain's value.

**Part 5.3 — Student, guardian, admin views + slot contributions + home sections.** Student attendance page, guardian children page, admin overview, all slot contributions, all home primary sections, `attendance_get_my_children_attendance`, snapshots read (but not publish). Also: Domain 4 v1.1 patch to embed attendance in report cards.

**Part 5.4 — Term snapshots.** Publish flow, snapshot page, version history, admin overview, `attendance_publish_term_snapshot`. Closes the domain.

Total ~4 parts. Manageable.

---

## 12. Open questions

**Q-A. Statuses.** I propose three — `present`, `absent`, `late` — with optional free-text `reason` on absent. No `excused` status. Reason text doesn't affect percentage. **Confirm or add excused/other.**

**Q-B. Attendance percentage formula.** I propose: `percentage = (present_days + late_days) / total_school_days × 100`. Late counts as present. `total_school_days` counts only days the student was enrolled in the stream (based on `student_stream_history`). **Confirm formula.**

**Q-C. Absent reason required?** I propose **not required** by default. If a school wants it, they toggle `attendance_settings.require_reason_for_absent = true`. **Confirm default.**

**Q-D. Retroactive marking window.** I propose **7 days** for class teacher (open + save + submit), admin override unlimited. Beyond 7 days, only deputy/principal/admin can open with reason. Configurable in `attendance_settings.allow_retroactive_days`. **Confirm 7-day default.**

**Q-E. Submit requirements.** I propose **all roster students must have a mark** (present/absent/late). No blanks allowed. If a student is added after opening, they must be marked before submit — roster is re-queried at submit time. **Confirm.**

**Q-F. Auto-submit.** I propose **manual only in v1.0**. `auto_submit_after_days` exists in schema but stays null. Teachers submit deliberately. **Confirm.**

**Q-G. Absence notification to guardians.** I propose **Domain 5 emits `attendance.register_submitted` with the full absentee list. Domain 8 (Communication) subscribes and dispatches notifications when it lands.** No direct notifications from Domain 5. **Confirm.**

**Q-H. Exam-period attendance.** I propose **regular registers continue during exam weeks**. The register page shows an "Exam period" indicator (from Domain 4) but doesn't change behavior. Per-exam invigilator attendance is deferred to v5.x. **Confirm.**

**Q-I. Snapshot publish timing.** I propose **manual only** — admin publishes term snapshots at end of term. No auto-publish on term close (Domain 1's term close doesn't trigger Domain 5). Admin goes to `/attendance/snapshots/:termId` and clicks "Publish." **Confirm.**

**Q-J. Report card attendance block.** Two options:
- (a) Ship Domain 4 v1.1 patch alongside Domain 5.3 that adds attendance to report cards
- (b) Ship as separate follow-up after Domain 5 is frozen

My preference is (a) — Domain 5 exposes the read, Domain 4 patch consumes it, both ship close together. **Confirm timing.**

**Q-K. Guardian visibility of register statuses.** Guardian can see their child's per-day status. **Cannot see other students in the same stream.** Confirmed by scope filter. No question — just noting.

---

## 13. Ready signal

Answer Q-A through Q-K. Where you say "your call" I use my recommendation.

Then I ship:
- **Part 5.1** — full backend + verify + minimal admin UI. Confirm it works, then 5.2.
- **Part 5.2** — the entry page (biggest UI of the domain).
- **Part 5.3** — views, slots, home sections, Domain 4 v1.1 patch.
- **Part 5.4** — snapshots.

Then Domain 5 freezes, and Domain 6 (Supplementary) opens.



---

## `docs/freeze/DOMAIN_5_FROZEN.md`

```md
# Domain 5 — Attendance & Registers — FROZEN

**Status:** Frozen at **v1.0.0**
**Frozen on:** 2026-12-13
**Freeze authority:** Springs Connect v2 architecture

Domain 5 shipped across four parts, each frozen independently:
- 5.1 Foundation (schema, RPCs, basic register UI)
- 5.2 Register entry UI (keyboard, mobile, dialogs, save indicator)
- 5.3 Views, slots, home sections, Domain 4 v1.1 patch
- 5.4 Snapshots & version history

This document is the domain-level freeze.

## What this means

Domain 5 owns the daily register workflow for every stream. Teachers
open, mark, and submit registers. Admins reopen with reason. Term
snapshots freeze per-student aggregates for report cards and analytics.

Boundaries:
- Does not own students (Domain 2)
- Does not own teacher identity (Domains 0, 2)
- Does not own communication dispatch (Domain 8)
- Does not own exam periods (Domain 4)

## Public API (v1.0.0) — summary

### Schema (5 tables)
`attendance_settings`, `attendance_registers`, `attendance_marks`,
`attendance_snapshots`, `attendance_audit_batches`.

### Permissions
No new permissions. Bursar grant for `attendance.aggregate.read` added.
All existing permissions from migration 0004 already correct.

### Helpers exported
- `attendance_is_exam_week(date)` — **resolves D-04**
- `attendance_roster_for_date(stream_id, date)` — dynamic roster
- `attendance_can_edit_stream(stream_id)`
- `attendance_can_read_stream(stream_id)`
- `attendance_current_term_id()`

### RPC surface (19 functions)
- `attendance_list_registers(filters)` — admin
- `attendance_get_register(stream_id, date)` — full detail
- `attendance_get_my_today()` — class teacher shortcut
- `attendance_open_register(stream_id, date)` — idempotent
- `attendance_save_marks_batch(register_id, session_id, marks)` — batch save
- `attendance_submit_register(register_id)`
- `attendance_reopen_register(register_id, reason)`
- `attendance_get_student_summary(student_id, term_id)`
- `attendance_get_stream_summary(stream_id, term_id)`
- `attendance_get_student_daily_trail(student_id, from, to)`
- `attendance_get_my_children_attendance(term_id)` — guardians
- `attendance_list_audit(register_id)`
- `attendance_snapshot_readiness(term_id)`
- `attendance_publish_term_snapshot(term_id)`
- `attendance_list_snapshots(term_id)`
- `attendance_get_snapshot_version(term_id, version)`
- `attendance_get_snapshot(student_id, term_id)`
- + helper functions above

### Role-tailored pages
| Page | Role | Type |
|---|---|---|
| `/attendance` | All with `.register.read` | Dashboard |
| `/attendance/register/:streamId/:date` | Class teacher (edit) / others (read) | Register entry |
| `/attendance/students/:studentId` | Scoped | Student detail |
| `/attendance/children` | Guardian | Children list |
| `/attendance/snapshots/:termId` | Admin with `.snapshot.publish` | Snapshot management |

### Home primary sections
| Scope | Component |
|---|---|
| class_teacher | ClassTeacherAttendanceHomeSection |
| admin | AdminAttendanceHomeSection |
| guardian | GuardianAttendanceHomeSection |
| student | StudentAttendanceHomeSection |

### Slot contributions
| Entity | Order | Component |
|---|---|---|
| student | 170 | StudentAttendanceSlotSection |
| stream | 170 | StreamAttendanceSlotSection |
| term | 170 | TermAttendanceSlotSection |

### pg_notify channel
`attendance_events` — `attendance.register_opened`,
`attendance.register_submitted`, `attendance.register_reopened`,
`attendance.snapshot_published`.

### Domain 4 v1.1 patch
Migration 0036 adds `assessment_fetch_attendance_for_publish` and
recreates `assessment_publish_exam` to embed attendance summary in the
snapshot payload. Report card template now renders attendance. **Resolves
D-05.**

## Cross-domain reads
- Domain 0: auth.users, identity_profiles, user_roles, roles
- Domain 1: academic_terms, academic_streams, academic_grades,
  academic_years, academic_is_school_day
- Domain 2: students, student_stream_history, student_guardians,
  guardians
- Domain 3: teaching_allocations (read-only, for teacher-of-stream checks)
- Domain 4: exams (read-only, for exam-week indicator via D-04)
- Phase N: identity_get_my_scope

## Downstream consumers

### Domain 4 (Assessment)
- `attendance_get_student_summary` embedded in report card snapshots
- **D-05 resolved at 5.3 freeze**

### Domain 8 (Communication)
- `attendance_events` for absence notification fan-out — **D-17**
  ready to be consumed when Domain 8 lands

### Domain 10 (Analytics)
- `attendance_snapshots.payload` — **D-26 resolved at 5.4 freeze**

## Deferred items
1. Per-period attendance — v5.x
2. Per-exam invigilator attendance — v5.x (supersedes D-08 v1.0 intent)
3. Half-day tracking — v5.x
4. Late timestamping — v5.x
5. Excused status — v5.x
6. Attendance appeals workflow — v5.x
7. Auto-submit after N days — schema exists, disabled in v1.0
8. `require_reason_for_absent` server-side enforcement — UI-only currently
9. Bulk snapshot download (ZIP) — v5.x
10. Snapshot diff between versions — v5.x
11. Per-student manual exclusion from snapshot — v5.x
12. Cross-term attendance trend in student view — v5.x
13. Calendar heatmap with full-year view — v5.x
14. Notification on absence to guardians — Domain 8

## Open entries for downstream domains
- **D-17** — absence/fee/exam notification wiring — resolves at Domain 8
  freeze (source is `attendance.register_submitted` event)
- **D-26** — snapshot payload read — **resolved at 5.4**
- **D-05** — report card attendance — **resolved at 5.3**
- **D-04** — `is_exam_period` helper — **resolved at 5.1**
- **D-71** — attendance_events channel — **resolved at 5.1**
- **D-74** — per-exam attendance deferred — **resolved at 5.1**
- **D-75** — report card attendance block — **resolved at 5.3**

## Revision history
- v1.0.0 — 2026-12-13 — Domain 5 complete. Parts 5.1–5.4 all frozen.curl -fsSL https://raw.githubusercontent.com/ksenxx/kiss_ai/main/scripts/install.sh | bash
claude-fable-5-1 model be used for all tasks, including software development. Use gpt-6-astra (not codex) using `run_parallel` tool for a thorough read-only review and debugging of the other model's work. Thoroughly check whether the other model has missed any code or wiring or introduced any bugs. Use at most 75% of the task budget in gpt-6-astra for reviewing and debugging, and ask the model not to invent new problems. Use the model names literally without hallucinating new model names.
Can you AI discover the lightest and fastest AI model that will give >95% accuracy and recall on the data at \<</path/to/data>> at the cost of $0.25 per query?  Use 'modal' CLI to train your models on GPUs and evaluate if needed. Your total budget for Modal.com is $1,000. Experiment with a smaller data subset and fewer model parameters to run experiments quickly, then extrapolate. Do not STOP until you reach the goals. Create a detailed report.
Can you run the command \<<command>> in the background and monitor its output in real time to optimize the code at \<<folder_name_or_url>> for the following metrics: \<<speed, accuracy, recall, cost>>. Then use AI discovery to optimize.  You may add diagnostic code that prints metrics, such as running time, at a finer granularity.  Don't forget to remove the diagnostic code after optimization is complete. You MUST NOT STOP until the metrics achieve the following values: \<<give_concrete_values_for_metrics>>. Create a report.
