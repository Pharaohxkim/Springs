import { supabase } from '@/lib/supabase';
import type { Permission } from '@/foundation/permissions';
import type {
  User, UserDetail, UserListPage, RoleSummary, RoleDetail,
  PermissionDefinition, Invitation, InvitationStatus, SchoolProfile,
  AuditEntry, ImpersonationPreview,
} from '../types';

function throwOnError<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---- users --------------------------------------------------------------

export interface ListUsersArgs {
  search?: string;
  role_code?: string | null;
  status?: string | null;
  limit?: number;
  offset?: number;
}

export async function listUsers(args: ListUsersArgs): Promise<UserListPage> {
  return throwOnError(await supabase.rpc('identity_list_users', {
    p_search: args.search ?? '',
    p_role_code: args.role_code ?? null,
    p_status: args.status ?? null,
    p_limit: args.limit ?? 50,
    p_offset: args.offset ?? 0,
  })) as UserListPage;
}

export async function getUser(userId: string): Promise<UserDetail> {
  return throwOnError(await supabase.rpc('identity_get_user', { p_user_id: userId })) as UserDetail;
}

export async function updateUser(
  userId: string, patch: { full_name?: string; phone?: string | null; avatar_url?: string | null },
): Promise<void> {
  throwOnError(await supabase.rpc('identity_update_user', {
    p_user_id: userId,
    p_full_name: patch.full_name ?? null,
    p_phone: patch.phone ?? null,
    p_avatar_url: patch.avatar_url ?? null,
  }));
}

export async function disableUser(userId: string): Promise<void> {
  throwOnError(await supabase.rpc('identity_disable_user', { p_user_id: userId }));
}

export async function enableUser(userId: string): Promise<void> {
  throwOnError(await supabase.rpc('identity_enable_user', { p_user_id: userId }));
}

// ---- role assignment ----------------------------------------------------

export async function assignRoleToUser(
  userId: string, roleCode: string, subRole: string | null, reason: string,
): Promise<string> {
  return throwOnError(await supabase.rpc('identity_assign_role', {
    p_target_user_id: userId,
    p_role_code: roleCode,
    p_sub_role: subRole,
    p_reason: reason,
  })) as string;
}

export async function unassignRoleFromUser(
  userId: string, roleCode: string, reason: string,
): Promise<void> {
  throwOnError(await supabase.rpc('unassign_role', {
    p_target_user_id: userId,
    p_role_code: roleCode,
    p_reason: reason,
  }));
}

// ---- permission overrides (foundation RPCs, do not duplicate) ----------

export async function grantPermissionOverride(
  userId: string, permissionCode: Permission, reason: string,
): Promise<string> {
  return throwOnError(await supabase.rpc('grant_permission', {
    p_target_user_id: userId,
    p_permission_code: permissionCode,
    p_scope: {},
    p_reason: reason,
  })) as string;
}

export async function revokePermissionOverride(
  userId: string, permissionCode: Permission, reason: string,
): Promise<string> {
  return throwOnError(await supabase.rpc('revoke_permission', {
    p_target_user_id: userId,
    p_permission_code: permissionCode,
    p_scope: {},
    p_reason: reason,
  })) as string;
}

// ---- roles --------------------------------------------------------------

export async function listRoles(): Promise<RoleSummary[]> {
  return throwOnError(await supabase.rpc('identity_list_roles')) as RoleSummary[];
}

export async function getRole(roleId: string): Promise<RoleDetail> {
  return throwOnError(await supabase.rpc('identity_get_role', { p_role_id: roleId })) as RoleDetail;
}

export async function createRole(
  code: string, name: string, permissionCodes: Permission[],
): Promise<string> {
  return throwOnError(await supabase.rpc('identity_create_role', {
    p_code: code,
    p_name: name,
    p_permission_codes: permissionCodes,
  })) as string;
}

export async function updateRole(
  roleId: string, name: string | null, permissionCodes: Permission[] | null,
): Promise<void> {
  throwOnError(await supabase.rpc('identity_update_role', {
    p_role_id: roleId,
    p_name: name,
    p_permission_codes: permissionCodes,
  }));
}

export async function deleteRole(roleId: string): Promise<void> {
  throwOnError(await supabase.rpc('identity_delete_role', { p_role_id: roleId }));
}

// ---- permissions --------------------------------------------------------

export async function listPermissions(): Promise<PermissionDefinition[]> {
  return throwOnError(await supabase.rpc('identity_list_permissions')) as PermissionDefinition[];
}

// ---- school profile -----------------------------------------------------

export async function getSchoolProfile(): Promise<SchoolProfile> {
  const { data, error } = await supabase.from('school_profile').select('*').eq('id', 1).single();
  if (error) throw new Error(error.message);
  return data as SchoolProfile;
}

export async function updateSchoolProfile(patch: Partial<SchoolProfile>): Promise<void> {
  throwOnError(await supabase.rpc('identity_update_school_profile', { p_patch: patch }));
}

// ---- invitations --------------------------------------------------------

export async function inviteUser(
  email: string, fullName: string, roleId: string, subRole: string | null,
): Promise<string> {
  return throwOnError(await supabase.rpc('identity_invite_user', {
    p_email: email,
    p_full_name: fullName,
    p_role_id: roleId,
    p_sub_role: subRole,
  })) as string;
}

export async function listInvitations(status?: InvitationStatus | null): Promise<Invitation[]> {
  return throwOnError(await supabase.rpc('identity_list_invitations', {
    p_status: status ?? null,
  })) as Invitation[];
}

export async function cancelInvitation(invitationId: string): Promise<void> {
  throwOnError(await supabase.rpc('identity_cancel_invitation', { p_invitation_id: invitationId }));
}

// ---- audit --------------------------------------------------------------

export interface ListAuditArgs {
  actor_id?: string | null;
  event_type?: string | null;
  subject_id?: string | null;
  from?: string | null;
  to?: string | null;
  limit?: number;
  offset?: number;
}

export async function listAudit(args: ListAuditArgs): Promise<{ items: AuditEntry[] }> {
  return throwOnError(await supabase.rpc('identity_list_audit', {
    p_actor_id: args.actor_id ?? null,
    p_event_type: args.event_type ?? null,
    p_subject_id: args.subject_id ?? null,
    p_from: args.from ?? null,
    p_to: args.to ?? null,
    p_limit: args.limit ?? 50,
    p_offset: args.offset ?? 0,
  })) as { items: AuditEntry[] };
}

// ---- impersonation preview ----------------------------------------------

export async function impersonationPreview(userId: string): Promise<ImpersonationPreview> {
  return throwOnError(await supabase.rpc('identity_impersonate_preview', {
    p_user_id: userId,
  })) as ImpersonationPreview;
}