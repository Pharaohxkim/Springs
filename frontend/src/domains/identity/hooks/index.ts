import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import type { Permission } from '@/foundation/permissions';
import * as api from '../api';
import type {
  UserDetail, RoleSummary, RoleDetail, PermissionDefinition, Invitation,
  SchoolProfile, AuditEntry, ImpersonationPreview, UserListPage,
} from '../types';
import { supabase } from '@/lib/supabase';

export interface EffectivePermission {
  code: string;
  domain: string;
  description: string;
  source_roles: string[];
  is_direct_grant: boolean;
  is_super_bypass: boolean;
}

export function useUserEffectivePermissions(userId: string | undefined) {
  return useQuery<EffectivePermission[]>({
    queryKey: ['identity', 'user-effective-permissions', userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        'identity_get_user_effective_permissions',
        { p_user_id: userId },
      );
      if (error) throw new Error(error.message);
      return (data ?? []) as EffectivePermission[];
    },
    enabled: !!userId,
    staleTime: 30_000,
  });
}
export function useUsers(args: api.ListUsersArgs) {
  return useQuery<UserListPage>({
    queryKey: ['identity', 'users', args],
    queryFn: () => api.listUsers(args),
    staleTime: 30_000,
  });
}

export function useUser(userId: string | undefined) {
  return useQuery<UserDetail>({
    queryKey: ['identity', 'user', userId],
    queryFn: () => api.getUser(userId!),
    staleTime: 30_000,
    enabled: !!userId,
  });
}

export function useRoles(enabled = true) {
  return useOfflineQuery<RoleSummary[]>({
    queryKey: ['identity', 'roles'],
    queryFn: () => api.listRoles(),
    cache: { domain: 'identity', entity: 'roles', id: 'all', ttl_s: 3600 },
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useRole(roleId: string | undefined) {
  return useQuery({
    queryKey: ['identity', 'role', roleId],
    queryFn: () => api.getRole(roleId!),
    enabled: !!roleId,
    staleTime: 60_000,
  });
}

export function usePermissions() {
  return useOfflineQuery<PermissionDefinition[]>({
    queryKey: ['identity', 'permissions'],
    queryFn: () => api.listPermissions(),
    cache: { domain: 'identity', entity: 'permissions', id: 'all', ttl_s: 24 * 3600 },
    staleTime: 60 * 60_000,
  });
}

export function useInvitations(status?: string | null) {
  return useQuery<Invitation[]>({
    queryKey: ['identity', 'invitations', status ?? 'any'],
    queryFn: () => api.listInvitations((status as Invitation['status']) ?? null),
    staleTime: 15_000,
  });
}

export function useSchoolProfile() {
  return useOfflineQuery<SchoolProfile>({
    queryKey: ['identity', 'school-profile'],
    queryFn: () => api.getSchoolProfile(),
    cache: { domain: 'identity', entity: 'school_profile', id: 'singleton', ttl_s: 3600 },
    staleTime: 60 * 60_000,
  });
}

export function useAuditLog(args: api.ListAuditArgs) {
  return useQuery<{ items: AuditEntry[] }>({
    queryKey: ['identity', 'audit', args],
    queryFn: () => api.listAudit(args),
    staleTime: 15_000,
  });
}

export function useImpersonationPreview(userId: string | undefined) {
  return useQuery<ImpersonationPreview>({
    queryKey: ['identity', 'impersonation-preview', userId],
    queryFn: () => api.impersonationPreview(userId!),
    enabled: !!userId,
    staleTime: 15_000,
  });
}

// ---- mutations ---------------------------------------------------------

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, patch }: { userId: string; patch: Parameters<typeof api.updateUser>[1] }) =>
      api.updateUser(userId, patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'user', vars.userId] });
      qc.invalidateQueries({ queryKey: ['identity', 'users'] });
    },
  });
}

export function useToggleUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, disable }: { userId: string; disable: boolean }) =>
      disable ? api.disableUser(userId) : api.enableUser(userId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'user', vars.userId] });
      qc.invalidateQueries({ queryKey: ['identity', 'users'] });
    },
  });
}

export function useAssignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; roleCode: string; subRole: string | null; reason: string }) =>
      api.assignRoleToUser(args.userId, args.roleCode, args.subRole, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'user', vars.userId] });
      qc.invalidateQueries({ queryKey: ['identity', 'users'] });
    },
  });
}

export function useUnassignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; roleCode: string; reason: string }) =>
      api.unassignRoleFromUser(args.userId, args.roleCode, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'user', vars.userId] });
      qc.invalidateQueries({ queryKey: ['identity', 'users'] });
    },
  });
}

export function useGrantOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; permission: Permission; reason: string }) =>
      api.grantPermissionOverride(args.userId, args.permission, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'user', vars.userId] });
    },
  });
}

export function useRevokeOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { userId: string; permission: Permission; reason: string }) =>
      api.revokePermissionOverride(args.userId, args.permission, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'user', vars.userId] });
    },
  });
}

export function useInviteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { email: string; fullName: string; roleId: string; subRole: string | null }) =>
      api.inviteUser(args.email, args.fullName, args.roleId, args.subRole),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['identity', 'invitations'] });
      qc.invalidateQueries({ queryKey: ['identity', 'users'] });
    },
  });
}

export function useCancelInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => api.cancelInvitation(invitationId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['identity', 'invitations'] });
    },
  });
}

export function useUpdateSchoolProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SchoolProfile>) => api.updateSchoolProfile(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['identity', 'school-profile'] });
    },
  });
}

export function useCreateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { code: string; name: string; permissionCodes: Permission[] }) =>
      api.createRole(args.code, args.name, args.permissionCodes),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['identity', 'roles'] });
    },
  });
}

export function useUpdateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { roleId: string; name: string | null; permissionCodes: Permission[] | null }) =>
      api.updateRole(args.roleId, args.name, args.permissionCodes),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['identity', 'role', vars.roleId] });
      qc.invalidateQueries({ queryKey: ['identity', 'roles'] });
    },
  });
}

export function useDeleteRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => api.deleteRole(roleId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['identity', 'roles'] });
    },
  });
}