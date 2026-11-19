import type { SyncAdapter } from '@/foundation/offline/adapters';
import { supabase } from '@/lib/supabase';

export const academicSyncAdapter: SyncAdapter = {
  domain: 'academic',
  version: 1,
  queryKeyPrefixes: [['academic']],
  async pullTick() {
    const { data } = await supabase.rpc('pull_tick', { p_domain: 'academic' });
    return data ?? {};
  },
  async push() {
    // Domain 1 has no offline writes in v1.0 — reads only.
  },
};