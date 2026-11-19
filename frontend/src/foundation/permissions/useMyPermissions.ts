import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import type { Permission } from './catalog';

interface PermissionRow {
  permission_code: string;
  scope: Record<string, unknown>;
}

function scopeIsGlobal(scope: Record<string, unknown> | undefined): boolean {
  return !scope || Object.keys(scope).length === 0;
}

function scopeEquals (
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  if (ak.length !== bk.length) return false;
  return ak.every((key) => a[key] === b[key]);
}

export function useMyPermissions() {
  return useQuery({
    queryKey: ['foundation', 'my-permissions'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_my_permissions');
      if (error) throw error;
      return (data ?? []) as PermissionRow[];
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

    const rows = data ?? [];
    const match = rows.some((row) => {
      if (row.permission_code !== permission) return false;
      const rowScope = row.scope ?? {};
      const rowIsGlobal = scopeIsGlobal(rowScope);

      if (scope === undefined) return rowIsGlobal;
      if (rowIsGlobal) return true;
      return scopeEquals(rowScope, scope);
    });

    return { allowed: match, loading: false };
  }, [data, isLoading, permission, scope]);
}