import type {
  OutboxItem,
  PullTickResult,
  PushResult,
  SyncAdapter,
} from '@/foundation/offline/types';
import { supabase } from '@/lib/supabase';

export const teachingSyncAdapter: SyncAdapter = {
  domain: 'teaching',
  version: 1,
  queryKeyPrefixes: [['teaching']],
  async pullTick(): Promise<PullTickResult[]> {
    const { data, error } = await supabase.rpc('pull_tick', { p_domain: 'teaching' });
    if (error) throw error;
    return data ?? [];
  },
  async push(_item: OutboxItem): Promise<PushResult> {
    return {
      ok: false,
      retry_class: 'validation',
      message: 'Teaching changes are online-only.',
    };
  },
};
