import type {
  OutboxItem,
  PullTickResult,
  PushResult,
  SyncAdapter,
} from '@/foundation/offline/types';
import { supabase } from '@/lib/supabase';

export const peopleSyncAdapter: SyncAdapter = {
  domain: 'people',
  version: 1,
  queryKeyPrefixes: [['people']],
  async pullTick(): Promise<PullTickResult[]> {
    const { data, error } = await supabase.rpc('pull_tick', { p_domain: 'people' });
    if (error) throw error;
    return data ?? [];
  },
  async push(_item: OutboxItem): Promise<PushResult> {
    return {
      ok: false,
      retry_class: 'validation',
      message: 'People changes are online-only.',
    };
  },
};
