import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import type { Permission } from './catalog';

export interface PermissionRow {
  permission_code: string;
  scope?: Record<string, unknown> | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPermissionRow(value: unknown): value is PermissionRow {
  return (
    isRecord(value) &&
    typeof value.permission_code === 'string' &&
    (value.scope == null || isRecord(value.scope))
  );
}

function scopeIsGlobal(scope: Record<string, unknown> | null | undefined): boolean {
  return !scope || Object.keys(scope).length === 0;
}

function scopeEquals(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  if (ak.length !== bk.length) return false;
  return ak.every((key) => a[key] === b[key]);
}

export function permissionIsGranted(
  rows: readonly PermissionRow[] | undefined,
  permission: Permission,
  scope?: Record<string, unknown>,
): boolean {
  return (rows ?? []).some((row) => {
    if (row.permission_code !== permission) return false;
    const rowScope = row.scope ?? {};
    const rowIsGlobal = scopeIsGlobal(rowScope);

    if (scope === undefined) return rowIsGlobal;
    if (rowIsGlobal) return true;
    return scopeEquals(rowScope, scope);
  });
}

export function useMyPermissions() {
  return useQuery({
    queryKey: ['foundation', 'my-permissions'],
    queryFn: async () => {
      const result = await supabase.rpc('get_my_permissions');
      if (result.error) throw result.error;
      const data: unknown = result.data ?? [];
      if (!Array.isArray(data)) throw new TypeError('Permission response must be an array.');
      const rows = data.filter(isPermissionRow);
      if (rows.length !== data.length)
        throw new TypeError('Permission response contains an invalid entry.');
      return rows;
    },
    // Permissions are invalidated on realtime events from the role/grant
    // tables (see usePermissionsRealtimeSync in Phase D) Five minutes is
    // the fallback
    staleTime: 60_000,
  });
}

/**
 * Client-side capability check. Mirrors has_permission() sematics exactly:
 *
 * scope === undefined     -> only global grants count
 * scope provided          -> global grants + matching-scoped grants count
 *
 * The server remains authoritative; this only drives UI visibility  
 */

export function useCan(
  permission: Permission,
  scope?: Record<string, unknown>,
): { allowed: boolean; loading: boolean } {
  const { data, isLoading } = useMyPermissions();

  return useMemo(() => {
    if (isLoading) return { allowed: false, loading: true };
    return { allowed: permissionIsGranted(data, permission, scope), loading: false };
  }, [data, isLoading, permission, scope]);
}
