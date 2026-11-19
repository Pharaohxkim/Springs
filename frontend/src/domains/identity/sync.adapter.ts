import type { SyncAdapter } from '@/foundation/offline/adapters';
import { supabase } from '@/lib/supabase';

export const identitySyncAdapter: SyncAdapter = {
  domain: 'identity',
  version: 1,
  queryKeyPrefixes: [['identity']],
  async pullTick() {
    const { data } = await supabase.rpc('pull_tick', { p_domain: 'identity' });
    return data ?? {};
  },
  async push() {
    // Domain 0 has no offline writes in v1.0 — reads only.
  },
};