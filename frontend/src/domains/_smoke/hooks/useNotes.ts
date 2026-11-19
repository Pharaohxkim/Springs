import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import { useOfflineMutation } from '@/foundation/offline/hooks/useOfflineMutation';
import { listNotes } from '../data/notes.data';
import type { SmokeNote } from '../types';

export function useNotes() {
  return useOfflineQuery<SmokeNote[]>({
    queryKey: ['smoke', 'notes'],
    queryFn: listNotes,
    cache: { domain: 'smoke', entity: 'notes', id: 'list', ttl_s: 3600 },
    staleTime: 30_000,
  });
}

export function useCreateNote() {
  return useOfflineMutation<{ title: string; body: string }, void>({
    domain: 'smoke',
    action: 'create',
    sensitivity: 'routine',
    mutationFn: async (input) => {
      const { error } = await supabaseRpcCreate(input.title, input.body);
      if (error) throw error;
    },
    invalidateKeys: [['smoke', 'notes']],
  });
}

export function useUpdateNote() {
  return useOfflineMutation<{ id: string; title: string; body: string }, void>({
    domain: 'smoke',
    action: 'update',
    sensitivity: 'routine',
    mutationFn: async (input) => {
      const { error } = await supabaseRpcUpdate(input.id, input.title, input.body);
      if (error) throw error;
    },
    invalidateKeys: [['smoke', 'notes']],
  });
}

export function useDeleteNote() {
  return useOfflineMutation<{ id: string }, void>({
    domain: 'smoke',
    action: 'delete',
    sensitivity: 'routine',
    mutationFn: async (input) => {
      const { error } = await supabaseRpcDelete(input.id);
      if (error) throw error;
    },
    invalidateKeys: [['smoke', 'notes']],
  });
}

// Thin RPC wrappers — imported lazily to keep mutationFn parallel
import { supabase as _sb } from '@/lib/supabase';
async function supabaseRpcCreate(title: string, body: string) {
  return _sb.rpc('create_smoke_note', { p_title: title, p_body: body });
}
async function supabaseRpcUpdate(id: string, title: string, body: string) {
  return _sb.rpc('update_smoke_note', { p_id: id, p_title: title, p_body: body });
}
async function supabaseRpcDelete(id: string) {
  return _sb.rpc('delete_smoke_note', { p_id: id });
}