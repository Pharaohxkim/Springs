import type { Permission } from '@/foundation/permissions';

export type UserStatus = 'active' | 'invited' | 'disabled';

export interface UserRoleAssignment {
  id: string;
  role_id: string;
  role_code: string;
  role_name: string;
  sub_role: string | null;
  granted_at: string;
}

export interface PermissionGrant {
  id: string;
  permission_code: string;
  scope: Record<string, unknown>;
  granted_at: string;
}

export interface PermissionRevoke {
  id: string;
  permission_code: string;
  scope: Record<string, unknown>;
  reason: string;
  revoked_at: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  status: UserStatus;
  roles: UserRoleAssignment[];
  created_at: string;
}

export interface UserDetail extends User {
  permission_grants: PermissionGrant[];
  permission_revokes: PermissionRevoke[];
}

export interface UserListPage {
  total: number;
  limit: number;
  offset: number;
  items: User[];
}

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
  is_system: boolean;
  permission_count: number;
  user_count: number;
}

export interface RoleDetail {
  id: string;
  code: string;
  name: string;
  is_system: boolean;
  permissions: Permission[];
}

export interface PermissionDefinition {
  code: Permission;
  domain: string;
  scope_kind: 'global' | 'stream' | 'subject' | 'self';
  description: string;
}

export type InvitationStatus = 'pending' | 'accepted' | 'cancelled' | 'expired';

export interface Invitation {
  id: string;
  email: string;
  full_name: string;
  role_code: string;
  role_name: string;
  sub_role: string | null;
  invited_by: string;
  accepted_at: string | null;
  cancelled_at: string | null;
  expires_at: string;
  created_at: string;
  status: InvitationStatus;
}

export interface SchoolProfile {
  id: number;
  name: string;
  short_name: string | null;
  motto: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  head_teacher_name: string | null;
  established_year: number | null;
  timezone: string;
  currency: string;
  academic_year_start_month: number;
  created_at: string;
  updated_at: string;
}

export interface AuditEntry {
  id: string;
  event_type: string;
  actor_id: string | null;
  subject_user_id: string | null;
  target_ref: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
}

export interface ImpersonationPreview {
  user_id: string;
  roles: Array<{ role_code: string; role_name: string; sub_role: string | null }>;
  effective_permissions: Permission[];
}