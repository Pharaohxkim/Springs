import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';
import { fetchFeatureFlags, isUserInRollout } from './data';

export const FEATURE_FLAGS_KEY = ['foundation', 'feature-flags'] as const;

function useFeatureFlagData() {
  return useQuery({
    queryKey: FEATURE_FLAGS_KEY,
    queryFn: fetchFeatureFlags,
    staleTime: 5 * 60_000,
  });
}

/**
 * Evaluate a feature flag. Returns false on error, loading, offline cold-boot,
 * or rollout miss — flags default to off. This is a safe degradation: adding
 * a flag never changes behaviour until enabled.
 */
export function useFeatureFlag(key: string): boolean {
  const { state } = useBoot();
  const { data } = useFeatureFlagData();
  const userId =
    state.kind === 'home' || state.kind === 'locked' ? state.session.userId : null;
  if (!userId) return false;
  const flag = data?.find((f) => f.key === key);
  if (!flag || !flag.enabled) return false;
  return isUserInRollout(userId, key, flag.rollout_pct);
}

/**
 * Realtime subscription — mounts once (AppShell) so any flag change
 * reaches the client within ~1s.
 */
export function useFeatureFlagsRealtimeSync(): void {
  const qc = useQueryClient();
  const { state } = useBoot();
  const userId =
    state.kind === 'home' || state.kind === 'locked' ? state.session.userId : null;

  useEffect(() => {
    if (!userId) return;

    const invalidate = () => {
      void qc.invalidateQueries({ queryKey: FEATURE_FLAGS_KEY });
    };

    const channel = supabase
      .channel('feature-flags')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'feature_flags' },
        invalidate,
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, qc]);
}