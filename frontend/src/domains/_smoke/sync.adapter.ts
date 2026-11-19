import { supabase } from '@/lib/supabase';
import type { SyncAdapter, OutboxItem, PushResult } from '@/foundation/offline/types';

interface CreatePayload { title: string; body: string }
interface UpdatePayload { id: string; title: string; body: string }
interface DeletePayload { id: string }

export const smokeSyncAdapter: SyncAdapter = {
  domain: 'smoke',
  version: 1,
  queryKeyPrefixes: [['smoke']],

  async pullTick() {
    const { data, error } = await supabase.rpc('pull_tick', { p_domain: 'smoke' });
    if (error) throw error;
    return (data ?? []) as { entity: string; latest_updated_at: string | null }[];
  },

  async push(item: OutboxItem): Promise<PushResult> {
    if (item.action === 'create') {
      const { title, body } = item.payload as CreatePayload;
      const { data, error } = await supabase.rpc('create_smoke_note', { p_title: title, p_body: body });
      if (error) return classifyError(error);
      return { ok: true };
    }
    if (item.action === 'update') {
      const { id, title, body } = item.payload as UpdatePayload;
      const { error } = await supabase.rpc('update_smoke_note', { p_id: id, p_title: title, p_body: body });
      if (error) return classifyError(error);
      return { ok: true };
    }
    if (item.action === 'delete') {
      const { id } = item.payload as DeletePayload;
      const { error } = await supabase.rpc('delete_smoke_note', { p_id: id });
      if (error) return classifyError(error);
      return { ok: true };
    }
    return { ok: false, retry_class: 'validation', message: `Unknown action: ${item.action}` };
  },
};

function classifyError(err: { code?: string; message: string }): PushResult {
  const code = err.code;
  if (code === '42501') return { ok: false, retry_class: 'auth', message: err.message };
  if (code === '22023' || code === '23514' || code === '02000')
    return { ok: false, retry_class: 'validation', message: err.message };
  if (code === '23505') return { ok: false, retry_class: 'conflict', message: err.message };
  if (code?.startsWith('5')) return { ok: false, retry_class: 'server', message: err.message };
  return { ok: false, retry_class: 'network', message: err.message };
}