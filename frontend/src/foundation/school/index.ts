import { supabase } from '@/lib/supabase';

let cached: string | null = null;
const listeners = new Set<(id: string) => void>();

export async function getSchoolId(): Promise<string> {
  if (cached) return cached;
  const { data, error } = await supabase.rpc('get_school_id');
  if (error) throw error;
  cached = data as string;
  for (const listener of listeners) listener(cached);
  return cached;
}

export function onSchoolIdKnown(fn: (id: string) => void): () => void {
  if (cached) fn(cached);
  listeners.add(fn);
  return () => listeners.delete(fn);
}
