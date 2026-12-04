# Domain 0 — Identity & Access — FROZEN

**Status:** Frozen at **v1.0.0**
**Frozen on:** 2026-11-17
**Freeze authority:** Springs Connect v2 architecture

## What this means

Domain 0 owns the people-shaped and access-shaped operations every other
domain assumes exist. Its public API (`useUser`, `useUsers`, `useRoles`,
`useSchoolProfile`, `useInvitations`, `SUB_ROLES`, `subRolesFor`) is stable
for all downstream domains. `school_profile` is the singleton every branded
document reads. `SUB_ROLES` is the canonical sub-role catalog for Domain 2
staff creation and Domain 7 bursar variants.

Changes to this contract require a version bump and an A6 entry.

## Verified invariants

### Schema
- `public.school_profile` exists, singleton (id = 1), RLS enabled, seeded.
- `public.invitations` exists, RLS enabled, one live per (school, email).
- `public.user_roles.sub_role` exists (nullable).
- `public.profiles.disabled_at` and `disabled_by` exist (nullable).
- RPCs: 18 (list, get, update, disable, enable, assign role with sub_role,
  list/get/create/update/delete role, list permissions, update school
  profile, invite, list invitations, cancel invitation, list audit,
  impersonate preview).
- Every RPC begins with a `has_permission` guard and writes an audit row
  via `fn_permission_audit` into the existing `permission_audit` table.

### Functional assertions
- `has_permission` returns false for any unknown permission (tested).
- super_admin bypass returns true for every catalog permission (tested).
- Bursar cannot hold `finance.payment.confirm` (D-24 preserved from seed;
  asserted in `verify_identity.sql`).
- Self-assignment rejected: `assign_role`, `identity_assign_role`,
  `unassign_role`, `grant_permission`, `revoke_permission` all block
  self-targeting (T-08).

### RLS tests (all green)
- `school_profile` readable by any authenticated user.
- `invitations` readable only with `identity.user.read`.
- Existing permission tables keep foundation RLS (unchanged).

### Boundary audit
- No deep imports: downstream domains import only from `domains/identity/index.ts`.
- No cross-domain leakage: Domain 0 does not import any other domain.
- The foundation is untouched except the additive route entries.

## Public API (v1.0.0)

### Types
`User`, `UserDetail`, `UserStatus`, `UserRoleAssignment`, `RoleSummary`,
`RoleDetail`, `PermissionDefinition`, `Invitation`, `InvitationStatus`,
`SchoolProfile`, `AuditEntry`, `ImpersonationPreview`, `PermissionGrant`,
`PermissionRevoke`.

### Constants
`SUB_ROLES`, `subRolesFor`, `RoleCode`.

### Hooks
`useUser`, `useUsers`, `useRoles`, `useSchoolProfile`, `useInvitations`.

### Components
Consumed only inside Domain 0: `UserStatusBadge`, `RoleBadge`,
`SubRolePicker`, `PermissionMatrix`.

### Rules
- Role assignment uses `identity_assign_role` when a sub-role is required;
  otherwise `assign_role` from foundation.
- Permission overrides use foundation `grant_permission` / `revoke_permission`
  (which already enforce A2 authority rules).
- Audit events are written by the RPC body, never by the client.

### Readiness checks
`identity.school-profile`, `identity.roles-seeded`.

### Version
`1.0.0` — initial freeze.

## Cross-domain table reads (documented exceptions)

None. Domain 0 does not read any other domain's tables. It reads
`auth.users`, `public.profiles`, and the foundation permission tables
(`roles`, `role_permissions`, `user_roles`, `user_permission_grants`,
`user_permission_revokes`, `permission_audit`, `permissions`) — all
foundation-owned.

## What Domain X inherits

- **Domain 1 (Academic):** uses the public `useUsers` API to select active
  `class_teacher` accounts for streams, plus `<Can>` for identity-gated
  actions. It does not import Domain 0 internals.
- **Domain 2 (People):** `SUB_ROLES`, `subRolesFor` (D-09, D-32). Staff
  creation form reads `SUB_ROLES.staff.values`. Student and guardian records
  link accepted accounts only when email and active role match (D-03, D-62).
- **Domain 3–6:** no direct dependency.
- **Domain 7 (Finance):** `useSchoolProfile` for currency / bank account
  defaults (D-33). `SUB_ROLES.bursar` for accounts vs. procurement
  distinction (D-14). D-24 invariant preserved.
- **Domain 8 (Communication):** `useSchoolProfile` for channel defaults
  (D-33).
- **Domain 10 (Analytics):** `identity_list_audit` via the same RPC.
- **Domain 11 (Settings):** reads school profile; writes remain Domain 0's
  (`identity_update_school_profile`). The "General" settings tab links to
  `/identity/school-profile`.

## Deferred items (documented, not blocking)

1. **JWT-minting impersonation** (D-34). v1.0 ships a read-only "Preview as
   user" (`identity_impersonate_preview`) that returns effective
   permissions and role summary. Full session-minting requires an Edge
   Function with the service role — deferred to v1.1.
2. **`identity-invite-send` Edge Function.** v1.0 records the invitation;
   the invite email must be sent from the Supabase dashboard. Branded
   template lands when Domain 8's provider is selected (D-35 / D-16).
3. **Admin sessions page.** Self-sessions are owned by foundation
   (`foundation/session/`). Admin's `identity.session.revoke_others` is
   gated in the catalog but the admin page is deferred to v1.1. The
   foundation surface ships first; Domain 0 will compose it when present.
4. **Bulk user import.** `ImportWizard` is ready; CSV→invitation mapping is
   deferred to v1.1.
5. **`user_roles.sub_role` on existing assignments.** No backfill needed —
   sub_role is nullable; existing seed assignments have `null`.
6. **Admin `on_auth_user_created` trigger replacement.** `0013` replaces
   the Phase D trigger with `identity_handle_auth_user_created`. If Phase D
   had extra behavior beyond profile creation, it is now captured here; the
   foundation's existing tests will confirm no regression.

## Downstream consumers of this domain

- Domain 1 — `useUsers` for class-teacher assignment.
- Domain 2 — `SUB_ROLES`, `subRolesFor`, `identity_invite_user`, and
  accepted account lookup through the public `useUsers` API.
- Domain 7 — `useSchoolProfile`, `SUB_ROLES.bursar`.
- Domain 8 — `useSchoolProfile`.
- Domain 11 — `useSchoolProfile`.

## Revision history

- v1.0.0 — 2026-11-17 — Initial freeze.










## Revision history

- v1.1.0 — 2026-11-19 — UI redesign. No API, hook, RPC, or behavior changes.
  All pages rebuilt against the design reference:
  - `UserListPage` — page-header + filter toolbar + styled DataTable + ContextMenu row actions + mobile FAB
  - `UserDetailPage` — `DetailLayout` (main = roles + overrides + slots, sidebar = profile card + quick links)
  - `InviteUserPage` — inline form + pending list with cancel
  - `RoleListPage` — DataTable + FormDrawer for create
  - `RoleDetailPage` — `DetailLayout` with matrix + name + metadata sidebar
  - `PermissionCatalogPage` — grouped sections with StampBadge scope indicators
  - `AuditLogPage` — DataTable + filter
  - `SchoolProfilePage` — grouped form fields, aligned with the reference pattern
  - `_shared/ui/` created (PageWrapper, DataTable, FormDrawer, DetailLayout, SearchInput, MobileFAB, hooks).
  - New UI conventions: toasts on successful mutations (previously silent), inline error messages.