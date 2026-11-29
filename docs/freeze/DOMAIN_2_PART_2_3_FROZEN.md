# Domain 2 — People — Part 2.3: Staff records — FROZEN

**Status:** Frozen at **v1.0.0** (Part 2.3)
**Frozen on:** 2026-11-21
**Freeze authority:** Springs Connect v2 architecture

## What this means

Part 2.3 adds employment records for staff. Distinct from logins (Domain 0)
and role assignments (Domain 0 via `user_roles`). A staff record holds
employment data: position, department, type, hire/exit dates, Kenya-specific
statutory IDs (TSC/KRA/NSSF/NHIF), emergency contact, qualifications.

**Roles are NOT duplicated here.** Role assignment (including sub_role) lives
on `user_roles`. The detail page displays both: employment from
`staff_records`, roles from `user_roles`. Deactivation revokes roles
atomically; reactivation does NOT re-grant them.

## Verified invariants

### Schema
- `public.staff_records` — `profile_id` NOT NULL UNIQUE, `is_active`
  mirrors active employment, dates check, exit/active mutex.
- `public.people_settings` — extended with `employee_prefix`,
  `employee_format`, `employee_next_sequence`.

### RPCs (10)
`people_next_employee_number`, `people_list_staff`,
`people_list_staff_departments`, `people_get_staff`,
`people_get_my_staff_record`, `people_list_unrecorded_staff_users`,
`people_create_staff`, `people_update_staff`, `people_deactivate_staff`,
`people_reactivate_staff`.

### Deactivation invariant
`people_deactivate_staff` in one transaction:
1. Collects active role codes into a payload
2. Revokes every active `user_roles` row for the profile
3. Sets `is_active = false`, `date_exited = today`, `exit_reason = reason`
4. Writes one audit row with the revoked role list
5. `pg_notify` staff.deactivated
6. Best-effort notifications to super_admin + principal

Reactivation restores `is_active` and clears exit fields, but does not
re-grant roles. Admin re-grants from Identity. Enforced by design.

### RLS
- `staff_records`: readable by `people.staff.read`, or by self (profile_id
  = auth.uid()). Manager uses `people_get_my_staff_record` for self-view.

### pg_notify channel
- `people_staff_events` — kinds: `staff.created`, `staff.updated`,
  `staff.deactivated`, `staff.reactivated`. (D-47)

## Public API (v1.0.0)

### Types
`EmploymentType`, `StaffListItem`, `StaffListPage`, `StaffDetail`,
`StaffRole`, `UnrecordedStaffUser`, `CreateStaffPayload`, `UpdateStaffPatch`.

### Constants
`EMPLOYMENT_TYPES`, `EMPLOYMENT_TYPE_LABELS`.

### Hooks
`useStaff(id)`, `useStaffDepartments()`, `useMyStaffRecord()`.

### Components (in-domain)
`StaffRow`, `StaffPreview`, `StaffForm`, `StaffStatusBadge`,
`DeactivateStaffDrawer`.

### UI
- **StaffListPage** — split view (420px + flex). Filters: search, department
  (dropdown from distinct values), "Include exited" toggle (default off).
- **StaffDetailPage** — `DetailLayout`. Main: Employment, Active roles
  (with link to Identity), Statutory IDs, Personal, Qualifications, Notes.
  Sidebar: Quick facts, Quick links.
- **StaffNewPage** — starts with a "Select user" section showing unrecorded
  staff-shaped users (has non-guardian/non-student role, no staff record).
  Search input filters. Picking one auto-fills name + email.
- **Deactivate flow** — drawer with impact summary (shows revoked role list),
  reason ≥ 10 chars, destructive button.

## Cross-domain table reads (documented exceptions)

Domain 2 reads `auth.users`, `identity_profiles`, `user_roles`, `roles`
(Domain 0) to build the unrecorded-users picker and to display active roles
on the staff detail page. Same pattern as Parts 2.1 and 2.2.

## What downstream domains inherit

- **Domain 3 (Teaching):** can resolve a staff record by profile_id to show
  position/department when displaying teacher allocations.
- **Domain 4 (Assessment):** can display teacher's formal position on
  report cards.
- **Domain 10 (Analytics):** can query `staff_records` for headcount, tenure
  distribution, department breakdown KPIs.

## Deferred items (documented, not blocking)

1. **Staff photo** — no photo column. The `identity_profiles.avatar_url`
   already exists (Domain 0) and is used for the avatar on the staff detail
   page. Staff-specific photo upload is redundant.
2. **Payroll / salary** — out of scope. Statutory IDs exist for record-keeping
   only. Domain 7 (Finance) would add payroll as a sub-domain if needed.
3. **Department catalog table** — departments are free text with a distinct-
   values picker. If the school wants a controlled vocabulary, promote to a
   lookup table in a later part. **v2.2**.
4. **Position catalog** — same story. Free text.
5. **Staff import** — Part 2.4 (Import wizard) covers students first; staff
   import is a 2.4 follow-up if time permits, otherwise v2.4.x.
6. **Bulk deactivate** — single-record only in v1.0. **v2.3.x**.
7. **Session revocation on deactivate** — sessions are not touched. Roles
   are revoked so permissions fail immediately, but the session row stays
   valid. Proper session revocation is foundation territory (Phase D) and
   would require a cross-domain RPC. Deferred; the permission revocation
   is the security boundary.

## Downstream consumers of this domain

- Domain 3: staff resolution by profile_id.
- Domain 4: staff position on report card.
- Domain 10: headcount KPIs.

## Open entries for downstream domains

- **D-47** — `people_staff_events` channel — **resolved at Part 2.3 freeze**.
- **D-09** — staff-to-teacher sub-role mapping — **fully resolved at Part 2.3
  freeze**. `SUB_ROLES` (from Domain 0) + `staff_records` (employment) +
  `user_roles.sub_role` (role flavour) together form the complete picture.

## Revision history

- v1.0.0 — 2026-11-21 — Part 2.3 initial freeze.