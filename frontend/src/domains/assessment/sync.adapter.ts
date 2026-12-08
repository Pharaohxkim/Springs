import type { SyncAdapter } from '@/foundation/offline/adapters';
import { supabase } from '@/lib/supabase';

export const assessmentSyncAdapter: SyncAdapter = {
  domain: 'assessment',
  version: 1,
  queryKeyPrefixes: [['assessment']],
  async pullTick() {
    const { data } = await supabase.rpc('pull_tick', { p_domain: 'assessment' });
    return data ?? {};
  },
  async push() {
    // Domain 4 Part 4.1 has no offline writes — reads only.
  },
};