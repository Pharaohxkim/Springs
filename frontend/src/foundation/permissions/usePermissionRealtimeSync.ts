import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';

/**
 * Subscribe to the current user's role, grant, and revoke tables.
 * Any change triggers a re-fetch of the permission set — capability
 * changes reach the UI without a page refresh.
 *
 * Mount exactly once per shell. Filtering on user_id keeps the
 * subscription narrow; RLS enforces the same on the server.
 */
export function usePermissionRealtimeSync(): void {
  const queryClient = useQueryClient();
  const { state } = useBoot();

  const userId =
    state.kind === 'home' || state.kind === 'locked' ? state.session.userId : null;

  useEffect(() => {
    if (!userId) return;

    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: ['foundation', 'my-permissions'] });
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
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}