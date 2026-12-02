import { supabase } from '@/lib/supabase';
import type { TeacherWorkloadItem } from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function listTeacherWorkload(): Promise<TeacherWorkloadItem[]> {
  return unwrap(
    await supabase.rpc('teaching_list_teacher_workload'),
  ) as TeacherWorkloadItem[];
}

export async function profileIsTeaching(profileId: string): Promise<boolean> {
  return unwrap(
    await supabase.rpc('teaching_profile_is_teaching', { p_profile_id: profileId }),
  ) as boolean;
}