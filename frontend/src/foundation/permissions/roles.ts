/**
 * Default system roles and their permission bundles.
 * super_admin is special-cased in has_permission() — not listed here.
 * Regenerate the SQL seed with `npm run gen:permission-seed`.
 */

import type { Permission } from './catalog';

export interface RoleDef {
  code: string;
  name: string;
  /** 'all' = every permission except the excluded ones. */
  permissions: Permission[] | 'all';
  exclude?: Permission[];
}

const ADMIN_ONLY: Permission[] = [
  'identity.user.impersonate',
  'identity.permission.grant',
  'identity.permission.revoke',
];

export const DEFAULT_ROLES: RoleDef[] = [
  { code: 'super_admin',     name: 'Super Administrator',  permissions: [] },
  { code: 'principal',       name: 'Principal',            permissions: 'all', exclude: ADMIN_ONLY },
  { code: 'deputy',          name: 'Deputy Principal',     permissions: [] },
  { code: 'bursar',          name: 'Bursar',               permissions: [] },
  { code: 'class_teacher',   name: 'Class Teacher',        permissions: [] },
  { code: 'subject_teacher', name: 'Subject Teacher',      permissions: [] },
  { code: 'guardian',        name: 'Guardian',             permissions: [] },
  { code: 'student',         name: 'Student',              permissions: [] },
  { code: 'staff',           name: 'Staff',                permissions: [] },
];