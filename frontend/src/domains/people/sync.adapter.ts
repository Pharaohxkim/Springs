import type { SyncAdapter } from '@/foundation/offline/adapters';
import { supabase } from '@/lib/supabase';

export const peopleSyncAdapter: SyncAdapter = {
  domain: 'people',
  version: 1,
  queryKeyPrefixes: [['people']],
  async pullTick() {
    const { data } = await supabase.rpc('pull_tick', { p_domain: 'people' });
    return data ?? {};
  },
  async push() {
    // Domain 2 (Part 2.1) has no offline writes — reads only.
  },
};