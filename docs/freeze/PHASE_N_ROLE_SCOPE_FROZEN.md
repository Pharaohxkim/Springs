# Phase N — Role Scope + Effective Permissions — FROZEN

**Status:** Frozen at **v1.1.0**
**Frozen on:** 2026-12-01
**Freeze authority:** Springs Connect v2 architecture

## What this means

Phase N is the sixth foundation addition (after A–M). It closes the
experience gap: every list shows what its caller's role implies, not
everything the caller's permission technically permits.

Two RPCs (`identity_get_my_scope`, `identity_get_user_effective_permissions`),
one frontend hook (`useMyScope`), one design primitive (`<RoleNote>`),
one new home registry (`registerHomePrimarySection`), and a HomePage
rewrite with a role-aware greeting and primary section.

Scope is enforced in list/detail RPCs and, for the sensitive student,
guardian, staff, stream, and photo reads, in RLS. The security boundary is
the combination of `has_permission()` and `identity_get_my_scope()`.

## Deliverables

### Backend (migration 0020)
- `identity_get_my_scope() → jsonb` — caller scope: is_admin, is_scoped,
  is_self_only, stream_ids, student_ids, subject_ids, staff_record_id,
  role_labels, display_name. Safe before Domain 3 — subject_ids is [] until
  teaching_allocations exists.
- `identity_get_user_effective_permissions(uuid) → jsonb` — computed
  effective permission set with origin info (role names, direct grant,
  super_admin bypass). Read-only.

### Enforcement (migration 0022)
- Wraps sensitive detail RPCs with scope checks and removes authenticated
  execution from their unscoped implementations.
- Applies scope-aware RLS to student, guardian, staff, stream, history,
  relationship, and student-photo reads.
- Removes default identity-directory access from teacher and staff role
  bundles, and grants the student role access to its own student record.
- Restricts staff self-service to the caller's record and redacts protected
  staff identifiers, contact data, and role data unless permitted.

### Frontend
- `foundation/session/useMyScope.ts` — hook
- `foundation/design/components/RoleNote.tsx` — informational banner
- `foundation/home/primary.ts` — `registerHomePrimarySection` registry
- `pages/HomePage.tsx` — role-aware greeting + primary section + widgets

### Domain 0
- `useUserEffectivePermissions` hook
- Effective permissions collapsible section on `UserDetailPage`

## Scope derivation

| Caller state | Primary scope | Notes |
|---|---|---|
| has super_admin/principal/deputy + `identity.user.read` | `admin` | All data visible |
| class_teacher role with stream assignment | `class_teacher` | Stream-scoped |
| subject_teacher role with teaching_allocations (Domain 3+) | `subject_teacher` | Subject-scoped |
| guardian role, no stream, no admin | `guardian` | Self only, even before children are linked |
| student role, no stream, no admin | `student` | Self only, even before a profile is linked |
| staff role | `staff` | Own staff record; identity data remains permission-gated |
| bursar role | `self` | Broad reads remain limited to granted permissions |
| any other combination | `self` | No role-specific primary section |

## Scope filter rule (used by retrofit RPCs)
if is_admin → all rows
else if cardinality(stream_ids) > 0 → rows linked to those streams
else if cardinality(student_ids) > 0 → rows linked to those students
else if is_scoped → no rows
else → all rows (fallback for broad-read permission holders without a scoped role)


The fallback is deliberate for broad-read roles such as bursar.
Known scoped roles (class_teacher, subject_teacher, guardian, student) never
fall back to all rows when they have no linked assignments; they see no rows
until those assignments exist.
The staff role is a separate self-record exception rather than a broad-scope
fallback.

## Not delivered (deferred)

1. **Scope enforcement for every domain.** Migration 0022 hardens the
   sensitive People and Academic records listed above; remaining domain
   RPCs must adopt equivalent scope checks as their role views are built.
2. **Dedicated sensitive-data permissions.** Staff fields are currently
   protected by self/admin rules and existing identity permissions; finer
   field-level grants can be introduced with a dedicated permission design.

## Downstream consumers

The retrofit People and Academic RPCs use `identity_get_my_scope()` or the
access helpers derived from it. List pages can render
`<RoleNote entity="..." />`. Domains with role-specific home experiences
register sections through `registerHomePrimarySection`.

## Revision history

- v1.0.0 — 2026-11-29 — Initial freeze.
- v1.0.1 — 2026-12-01 — Scoped roles with no assignments return no rows;
  combined teacher scopes are preserved; super_admin bypass matches the
  permission engine.
- v1.1.0 — 2026-12-01 — Hardened selected direct reads and detail RPCs;
  refreshed permission-dependent query state on role and permission changes.


## Revision history

- v1.0.1 — 2026-12-02 — Bug fix carried in Domain 3 Part 3.3B migration:
  `identity_get_my_scope()` was overwriting `stream_ids` with subject-teacher
  streams, losing class-teacher streams when both apply. Now unions both.
  Behaviour for callers with only one of the two is unchanged.  