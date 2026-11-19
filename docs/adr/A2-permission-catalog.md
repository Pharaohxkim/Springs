# A2 — Permission Catalog v0

Status: Accepted
Date: 2026-11-07
Related: A1, A4, A6

## Model

Authorization is capability-based. Roles are bundles; permissions are atoms.
Nothing in the codebase checks a role name for access. Everything checks a
permission.

    User ──has many──> Role ──has many──> Permission
    User ──may also──> Direct grant (additive) or Direct revoke (subtractive)

Effective permission set for a user:

    effective = (permissions of active roles ∪ direct grants) − direct revokes

Grants and revokes are stored as rows with `granted_by` / `revoked_by` and
timestamps. Both are auditable. Neither can be written directly by a client;
all changes go through RPCs.

## Scope axes

Every permission has a scope kind:

| Scope kind | Meaning | Example |
|---|---|---|
| `global` | Applies to the whole school | `finance.invoice.create` |
| `stream:{id}` | Applies to a specific stream | `attendance.register.write` |
| `subject:{id}` | Applies to a subject in a stream | `assessment.marks.write` |
| `self` | Applies to the caller only | `people.student.read` |

A user may hold the same permission with different scopes. `has_permission`
accepts an optional scope; if absent, checks any scope.

v0 uses `global` for everything. The scope column exists in the schema from
day one so adding scoped permissions later is additive.

## Authority rules

1. To grant a permission, the grantor must (a) have `permission.grant`, and
   (b) already hold the permission being granted.
2. To revoke a permission, the grantor must have `permission.revoke` and the
   revoke must not remove the last `super_admin`-equivalent capability from
   the school (orphan guard).
3. Roles are managed by `role.manage` holders. System roles cannot be
   deleted; only cloned.
4. A user cannot grant a permission to themselves. Self-grant requires
   another holder.
5. `super_admin` is the root role and cannot be deleted. Its permission set
   is the full catalog and cannot be edited.
6. `permission.grant` and `permission.revoke` are themselves permissions and
   must be granted by a `super_admin`.

## Full catalog v0

Every permission lives under exactly one domain. Domains may add permissions
additively; they may never repurpose one.

### Identity & access (Domain 0)

    identity.user.read
    identity.user.create
    identity.user.update
    identity.user.disable
    identity.user.impersonate
    identity.role.read
    identity.role.manage
    identity.permission.read
    identity.permission.grant
    identity.permission.revoke
    identity.session.revoke_others
    identity.audit.read
    identity.school_profile.read
    identity.school_profile.manage

### Academic structure (Domain 1)

    academic.year.read
    academic.year.manage
    academic.term.read
    academic.term.manage
    academic.term.close
    academic.promotion.plan
    academic.promotion.execute
    academic.calendar.read
    academic.calendar.manage
    academic.stream.read
    academic.stream.manage
    academic.grade.read

### People (Domain 2)

    people.student.read
    people.student.create
    people.student.update
    people.student.transfer_stream
    people.student.change_status
    people.student.import
    people.student.export
    people.guardian.read
    people.guardian.link
    people.guardian.unlink
    people.staff.read
    people.staff.create
    people.staff.update

### Teaching (Domain 3)

    teaching.subject.read
    teaching.subject.create
    teaching.allocation.read
    teaching.allocation.manage
    teaching.timetable.read
    teaching.timetable.generate
    teaching.timetable.publish
    teaching.timetable.amend
    teaching.workload.read

### Assessment (Domain 4)

    assessment.exam.read
    assessment.exam.create
    assessment.exam.schedule
    assessment.exam.enter_marks
    assessment.exam.submit_marks
    assessment.exam.review_marks
    assessment.exam.publish
    assessment.exam.close_window
    assessment.exam.delete
    assessment.custom.read
    assessment.custom.create
    assessment.report_card.read
    assessment.report_card.generate
    assessment.report_card.publish
    assessment.snapshot.read

### Attendance (Domain 5)

    attendance.register.read
    attendance.register.open
    attendance.register.save
    attendance.register.submit
    attendance.register.reopen
    attendance.aggregate.read
    attendance.snapshot.read
    attendance.snapshot.publish
    attendance.audit.read

### Supplementary & activities (Domain 6)

    supplementary.program.read
    supplementary.program.manage
    supplementary.enrollment.read
    supplementary.enrollment.manage
    supplementary.session.read
    supplementary.session.open
    supplementary.session.save
    supplementary.session.cancel
    supplementary.payment.record
    supplementary.payment.confirm
    supplementary.payment.reject
    supplementary.split.record
    supplementary.waive.apply
    supplementary.waive.remove
    supplementary.activity.read
    supplementary.activity.create
    supplementary.activity.participant.manage
    supplementary.activity.payment.record
    supplementary.activity.refund
    supplementary.balance.read
    supplementary.rollover.execute
    supplementary.audit.read

### Finance (Domain 7)

    finance.vote_head.read
    finance.vote_head.manage
    finance.bank_account.read
    finance.bank_account.manage
    finance.structure.read
    finance.structure.manage
    finance.discount.read
    finance.discount.manage
    finance.invoice.read
    finance.invoice.create
    finance.invoice.cancel
    finance.invoice.generate_term
    finance.payment.read
    finance.payment.record
    finance.payment.confirm
    finance.payment.refund
    finance.write_off.create
    finance.opening_balance.apply
    finance.adjustment.apply
    finance.statement.read
    finance.statement.export
    finance.rollover.execute
    finance.audit.read
    finance.kpi.read

### Communication (Domain 8)

    communication.announcement.read
    communication.announcement.create
    communication.announcement.edit
    communication.announcement.send
    communication.announcement.withdraw
    communication.announcement.audience.resolve
    communication.channel.read
    communication.channel.manage
    communication.channel.member.manage
    communication.message.read
    communication.message.send
    communication.message.edit
    communication.message.delete_own
    communication.message.delete_any
    communication.dm.create
    communication.attachment.upload
    communication.audit.read

### Operations (Domain 9)

    operations.asset.read
    operations.asset.manage
    operations.library.read
    operations.library.manage
    operations.stock.read
    operations.stock.manage

### Analytics (Domain 10)

    analytics.dashboard.read
    analytics.dashboard.create
    analytics.report.export
    analytics.kpi.read_all

### Settings (Domain 11)

    settings.general.read
    settings.general.manage
    settings.branding.manage
    settings.notification.manage
    settings.audit.read

### Cross-cutting (foundation)

    foundation.document.print
    foundation.document.export
    foundation.import.execute
    foundation.job.read
    foundation.job.retry
    foundation.offline.manage (retry/discard queue items for others)
    foundation.health.read

That is ~180 permissions in v0. It grows only by domain addition, never by
repurposing.

## Default role bundles

System roles. All seeded. All editable (except `super_admin`).

| Role code | Name | Permission set |
|---|---|---|
| `super_admin` | Super Administrator | Every permission (unrestricted, not editable) |
| `principal` | Principal | Full school operations minus identity.impersonate, identity.permission.grant, identity.permission.revoke |
| `deputy` | Deputy Principal | Read-heavy across domains; write limited to academic, attendance, assessment, communication |
| `bursar` | Bursar | All finance.* and supplementary.payment.* minus finance.payment.confirm, finance.write_off.create, finance.rollover.execute (those require admin approval in v1) |
| `class_teacher` | Class Teacher | Read own stream; write attendance, assessment marks for own stream; send messages in own stream channel |
| `subject_teacher` | Subject Teacher | Read own allocation; write assessment marks for own subjects; read attendance |
| `guardian` | Guardian | Read own children's data across domains (people, attendance, assessment, finance, supplementary); send in family channels |
| `student` | Student | Read own data; send in class channel; read published assessments |
| `staff` | Staff (non-teaching) | Read general school data; write scoped to assigned area |

Bundle composition is a seed migration; the catalog const and DB are the same
source of truth (test-asserted).

## Grant / revoke semantics

Grants are **additive** — they extend what roles already give.
Revokes are **subtractive** — they remove a permission a role would otherwise
provide.

Revoke takes precedence over grant.

Both are auditable. Both are stored per-user, per-permission, with scope.

    user_permission_grants   (user_id, permission, scope, granted_by, granted_at, revoked_at)
    user_permission_revokes  (user_id, permission, scope, revoked_by, revoked_at)

An inactive row has `revoked_at NOT NULL`; it is kept for audit.

## Enforcement points

Three places check permissions, and they must agree:

1. **Client `<Can>` / `useCan`** — for UX only. Hides or disables UI. Never
   the security boundary.
2. **Postgres RLS policies** — for table reads and writes. Every policy
   begins with `has_permission(auth.uid(), '<perm>')` or a scope-aware
   variant.
3. **Postgres RPC bodies** — every RPC that mutates begins with a
   `has_permission` guard. RPCs that return sensitive reads also guard.

The single SQL function:

    create or replace function public.has_permission(
      uid uuid,
      perm text,
      scope jsonb default null
    ) returns boolean
    language plpgsql
    stable
    security definer
    set search_path = public
    as $$ ... $$;

It joins user_roles → role_permissions → permissions, plus direct grants,
minus direct revokes, and optionally filters by scope. Memoized per-request
via a temp table or `pg_temp` cache (implementation detail; behavioral
contract: must be fast enough for RLS at row granularity — p95 < 1ms).

## Catalog const (frontend)

Exported from `frontend/foundation/permissions/catalog.ts`:

    export const PERMISSIONS = {
      'finance.invoice.read': { domain: 'finance', scope: 'global', description: 'Read invoices' },
      // ... every permission
    } as const;

    export type Permission = keyof typeof PERMISSIONS;

Typed everywhere. No string literals for permissions outside this const.

## DB mirror

Seed migration `0002_permission_catalog.sql` inserts every permission into
`public.permissions`. A test in `supabase/tests/` asserts catalog parity
between the TS const and the DB table.

## Test contract

Every domain, on freeze, must ship:

- A test proving `has_permission` returns false for a user with no
  matching role/grant.
- A test proving RLS blocks the operation via RPC for a non-permitted user.
- A test proving the client `<Can>` hides the action for the same user.
- A test proving the permitted user can complete the operation.

The three layers agree, or the domain is not frozen.

## Versioning

- Adding a permission = minor bump to `PERMISSION_CATALOG_VERSION`.
- Renaming a permission = breaking; requires a migration that renames DB
  rows and a frontend const change; audit downstream `<Can>` uses.
- Removing a permission = breaking; requires a migration and downstream audit.