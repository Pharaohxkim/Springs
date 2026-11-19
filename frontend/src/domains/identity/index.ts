// Public API of Domain 0 — the only surface downstream domains may import.
export type {
  User,
  UserDetail,
  UserStatus,
  UserRoleAssignment,
  RoleSummary,
  RoleDetail,
  PermissionDefinition,
  Invitation,
  InvitationStatus,
  SchoolProfile,
  AuditEntry,
  ImpersonationPreview,
  PermissionGrant,
  PermissionRevoke,
} from './types';

export { SUB_ROLES, subRolesFor, type RoleCode } from './constants';

export {
  useUser,
  useUsers,
  useRoles,
  useSchoolProfile,
  useInvitations,
} from './hooks';