# Domain 0 — Identity & Access — FROZEN

**Status:** Frozen at **v2.4.0**
**Frozen on:** [DATE]
**Freeze authority:** [YOUR NAME]

## What this means

Every file under `src/domains/identity/` and every artifact under
`supabase/migrations/0001_identity_access.sql` is now locked.

No changes to Domain 0 are permitted except:

1. **Bug fixes** that restore behaviour to what this contract already
   specifies.
2. **Additive exports** on `index.ts` (new `useX` hooks, new `XBadge`
   components) — a minor version bump.
3. **Non-breaking schema additions** to identity — new nullable columns,
   indexes, or additive tables. A minor version bump.
4. **Security patches** — always permitted, always documented here.

Any other change — including renaming a type, changing a permission matrix
cell, or altering the Springs ID format — requires:

1. A written revision to the Domain 0 contract.
2. A version bump.
3. A migration path for existing data.
4. An audit of every downstream domain that imports from `@/domains/identity`.

## Verified invariants

- [x] All 5 tables present, RLS enabled (`verify_identity.sql` block 6)
- [x] All CHECK constraints and triggers present (`verify_identity.sql` blocks 3–4)
- [x] All 5 RPCs present (`verify_identity.sql` block 5)
- [x] Demo accounts: `SSA-ADM-2026-001` (super_admin), `SSA-ADM-2026-002` (principal)
- [x] Sequence `('ADM', 2026)` at value 2
- [x] `school_profile` singleton present
- [x] All existing `springs_id` values match `^SSA-(ADM|TCH|PRT|STD|STF)-\d{4}-\d{3}$`
- [x] No invalid (role, sub_role) pairs
- [ ] Sub-role permission grants, admin route guards, and data-level enforcement verified after migration `0036_subrole_access_grants.sql` is applied
- [x] RLS Test 1: non-admin sees 0 profiles
- [x] RLS Test 2: non-admin insert blocked
- [x] RLS Test 3: direct audit-log insert blocked
- [x] RLS Test 4: `get_email_by_springs_id` callable by anon
- [x] RLS Test 5: `create_academy_user` rejects anon
- [x] RLS Test 6: `change_user_role` rejects non-admin
- [ ] RLS Test 7 (deferred): non-admin self-promotion blocked — run once a teacher account exists
- [x] RLS Test 8: inactive users do not resolve via login RPC
- [x] Boundary audit: no deep cross-domain imports
- [x] Boundary audit: no engine leakage
- [x] Boundary audit: no shell-page imports from inside the domain
- [x] Boundary audit: no raw HTTP fetches

## Public API (v2.4.0)

The following are the ONLY symbols other domains may import. Full list in
`src/domains/identity/index.ts`.

**Types:** `IdentityRole`, `SubRole`, `ProfileStatus`, `Profile`,
`SchoolProfile`, `PermissionAction`, `PermissionGrant`, `AuthAuditLogEntry`,
`SpringsIdSequence`, and every DTO.

**Hooks:** `useCurrentUser`, `useProfile`, `useProfiles`,
`useProfileRoleAssignments`, `useSwitchActiveRole`, `usePermissions`,
`useAuthAuditLog`, `useSpringsIdSequences`, `useCreateAcademyUser`.

**Components:** `RoleBadge`, `ProfileCard`, `AuditLogEntry`,
`InviteUserDialog`, `SpringsIdReveal`.

**Rules:** `hasPermission`, `resolvePermissions`, `isSuperAdmin`, `isPrincipal`,
`isDeputy`, `isClassTeacher`, `hasTeachingDuties`, `isLastOwner`,
`wouldOrphanSchool`.

**Constants:** `SSA_SCHOOL_ID`.

## What Domain 1 (Academic Structure) inherits

- `usePermissions().has('...')` is the only permission gate.
- Every table Domain 1 creates carries `school_id uuid NOT NULL DEFAULT public.ssa_school_id()`.
- Every read/write filters by `SSA_SCHOOL_ID`.
- Every new user-triggering action writes `log_auth_event('...')` if it's an auth-tier event, or writes to its own domain-specific audit table if it's not.
- New Springs ID prefixes (e.g. `SSA-STD`, `SSA-PRT` for students and guardians) are issued by Domain 2 (People), not Domain 0. Domain 0 owns the sequence mechanics; Domain 2 calls the same `springs_id_sequences` table with its own role prefix.
- Any administrative change to `profiles.role` or `profiles.sub_role` goes through
  `change_user_role_with_assignments`, which delegates authorization to
  `change_user_role` and synchronizes parent/teacher role assignments. New
  parent/teacher profiles also receive an assignment automatically. Changing
  the active role between parent and teacher preserves both assignments;
  administrators remove an additional role explicitly after its dependent
  records are cleared. Active-role switches go through
  `switch_my_active_role`. Neither client flow updates these fields directly.
- Parent and teacher assignments are stored in `profile_role_assignments`; `profiles.role` and `profiles.sub_role` remain the active-role source used by existing database policies and RPCs. Switching is global per account, so all active sessions use the selected role after their next server check. Assignments do not union permissions.
- `super_admin` is the full administrator. Principal and Deputy receive distinct default
  permissions; additional capabilities are persistent grants managed only by an active
  super administrator. Grant changes require a reason and are audited, and revocation
  takes effect on the next permission refresh.
- Admin navigation and routes use the same permission vocabulary. Database read policies
  and write guards enforce the corresponding capabilities for covered administrative
  tables; exam create, schedule, review, and publish are distinct permissions.
- Only active administrators may add or remove a parent/teacher assignment. A
  teacher assignment requires a valid teacher sub-role. Accounts must retain at
  least one of the parent or teacher roles while using this workflow. A role
  cannot be removed while class-teacher, teaching-allocation, or student-guardian
  records depend on it. Removing the active role selects the remaining
  assignment and its sub-role.

## Downstream consumers of this domain

| Domain     | What it imports | Introduced in |
| ---------- | --------------- | ------------- |
| (none yet) | —               | —             |

## Revision history

| Version | Date       | Change                                                                                                                                            | Author  |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1.0.0   | [DATE]     | Initial freeze                                                                                                                                    | [NAME]  |
| 1.1.0   | 2026-10-20 | Export reusable invitation and one-time credential components for guided staff onboarding; invitation dialog supports an initial and locked role. | Copilot |
| 2.0.0   | 2026-10-22 | Profile and user-list avatar fallbacks use deterministic geometric marks; profile fields and permissions are unchanged.                           | Copilot |
| 2.1.0   | 2026-10-24 | Support assigned parent + teacher roles with a server-enforced global active role, administrator role management, and audited switching.          | Copilot |
| 2.3.0   | 2026-10-26 | Export role/sub-role predicates for principal, deputy, class teacher, and teaching-duty dashboard composition; permission matrix unchanged.        | Copilot |
| 2.4.0   | 2026-10-26 | Differentiate Principal/Deputy defaults, add persistent super-admin-managed grants, route checks, and database permission enforcement.               | Copilot |
