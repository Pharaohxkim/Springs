import type { SyncAdapter } from '@/foundation/offline/adapters';
import { supabase } from '@/lib/supabase';

export const attendanceSyncAdapter: SyncAdapter = {
  domain: 'attendance',
  version: 1,
  queryKeyPrefixes: [['attendance']],
  async pullTick() {
    const { data } = await supabase.rpc('pull_tick', { p_domain: 'attendance' });
    return data ?? {};
  },
  async push() {
    // Reads-only in v1.0; offline mark writes land in 5.2 with useOfflineMutation.
  },
};