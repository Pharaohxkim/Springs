import { supabase } from '@/lib/supabase';
import type { SmokeNote } from '../types';

export async function listNotes(): Promise<SmokeNote[]> {
  const { data, error } = await supabase
    .from('smoke_notes')
    .select('id, title, body, created_by, created_at, updated_at')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data as SmokeNote[];
}