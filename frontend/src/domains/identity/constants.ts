/**
 * Sub-role catalog. A role either has sub-roles (dropdown required on
 * assignment) or not. Consumed by Domain 0's invite/role-assign UI and by
 * Domain 2's staff creation form (D-09, D-32). Refinable when Domains 2/7
 * land, via A6 protocol.
 */
export const SUB_ROLES = {
  super_admin:     { label: 'Super Administrator', values: null },
  principal:       { label: 'Principal',           values: null },
  deputy:          { label: 'Deputy Principal',    values: null },
  bursar:          { label: 'Bursar',              values: ['accounts', 'procurement'] as const },
  class_teacher:   { label: 'Class Teacher',       values: null },
  subject_teacher: { label: 'Subject Teacher',     values: null },
  guardian:        { label: 'Guardian',            values: null },
  student:         { label: 'Student',             values: null },
  staff:           {
    label: 'Staff',
    values: ['librarian', 'driver', 'security', 'cleaner', 'cook', 'groundskeeper', 'nurse'] as const,
  },
} as const;

export type RoleCode = keyof typeof SUB_ROLES;

export function subRolesFor(roleCode: string): readonly string[] | null {
  const entry = (SUB_ROLES as Record<string, { values: readonly string[] | null }>)[roleCode];
  return entry?.values ?? null;
}