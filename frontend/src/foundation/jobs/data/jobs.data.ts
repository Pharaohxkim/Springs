import { supabase } from '@/lib/supabase';
import type { Job, JobKind } from '../types';

const JOB_COLS = 'id, kind, status, params, result, error, attempts, max_attempts, created_at, started_at, completed_at';

export async function submitJob(kind: JobKind, params: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.rpc('submit_job', {
    p_kind: kind,
    p_params: params,
  });
  if (error) throw error;
  return data as string;
}

export async function fetchJob(id: string): Promise<Job> {
  const { data, error } = await supabase
    .from('jobs')
    .select(JOB_COLS)
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as Job;
}