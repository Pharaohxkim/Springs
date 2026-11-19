import { supabase } from '@/lib/supabase';

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  rollout_pct: number;
  description: string | null;
}

export async function fetchFeatureFlags(): Promise<FeatureFlag[]> {
  const { data, error } = await supabase
    .from('feature_flags')
    .select('key, enabled, rollout_pct, description');
  if (error) throw error;
  return (data ?? []) as FeatureFlag[];
}

/**
 * Deterministic user-in-rollout check. Same (userId, key) always produces the
 * same result, so a user doesn't flicker in and out across reloads.
 */
export function isUserInRollout(userId: string, key: string, pct: number): boolean {
  if (pct >= 100) return true;
  if (pct <= 0) return false;
  const s = `${userId}:${key}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h) % 100 < pct;
}