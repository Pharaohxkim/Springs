import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';

/**
 * Subscribe to the current user's role and direct-permission changes, plus
 * role-bundle changes. Resetting the query cache prevents stale scoped data
 * from surviving a permission change.
 *
 * Mount exactly once per shell. User-specific subscriptions are filtered by
 * user_id; role-bundle updates are global because they affect assigned users.
 */
export function usePermissionRealtimeSync(): void {
  const queryClient = useQueryClient();
  const { state } = useBoot();

  const userId =
    state.kind === 'home' || state.kind === 'locked' ? state.session.userId : null;

  useEffect(() => {
    if (!userId) return;

    const invalidate = () => {
      void queryClient.resetQueries();
    };

    const channel = supabase
      .channel(`permissions:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_roles',
          filter: `user_id=eq.${userId}`,
        },
        invalidate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_permission_grants',
          filter: `user_id=eq.${userId}`,
        },
        invalidate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_permission_revokes',
          filter: `user_id=eq.${userId}`,
        },
        invalidate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'role_permissions',
        },
        invalidate,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}