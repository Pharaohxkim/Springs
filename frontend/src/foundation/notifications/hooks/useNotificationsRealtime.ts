import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';
import { NOTIFICATIONS_KEY } from './useNotifications';
import type { AppNotification } from '../types';

const FRESH_THRESHOLD_MS = 5_000;

interface Options {
  /** Called for new notifications created within the last 5 seconds. */
  onNew?: (notification: AppNotification) => void;
}

export function useNotificationsRealtime(options: Options = {}): void {
  const queryClient = useQueryClient();
  const { state } = useBoot();

  const userId =
    state.kind === 'home' || state.kind === 'locked' ? state.session.userId : null;

  useEffect(() => {
    if (!userId) return;

    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    };

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          invalidate();
          const row = payload.new as AppNotification;
          const ageMs = Date.now() - new Date(row.created_at).getTime();
          if (ageMs < FRESH_THRESHOLD_MS) {
            options.onNew?.(row);
          }
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        invalidate,
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        invalidate,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
    // options.onNew identity intentionally excluded — consumers should use
    // useRef if they need a stable handler. See usage in AppShell.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, queryClient]);
}