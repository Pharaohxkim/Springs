import { supabase } from '@/lib/supabase';
import type {
  PublishedTimetable,
  TeacherTimetable,
  TimetableVersionSummary,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function getStreamTimetable(
  streamId: string,
  asOfDate?: string,
): Promise<PublishedTimetable> {
  return unwrap(
    await supabase.rpc('teaching_get_stream_timetable', {
      p_stream_id: streamId,
      p_as_of_date: asOfDate ?? null,
    }),
  ) as PublishedTimetable;
}

export async function getTeacherTimetable(
  teacherProfileId: string,
  weekStart?: string,
): Promise<TeacherTimetable> {
  return unwrap(
    await supabase.rpc('teaching_get_teacher_timetable', {
      p_teacher_profile_id: teacherProfileId,
      p_week_start: weekStart ?? null,
    }),
  ) as TeacherTimetable;
}

export async function getMyTimetable(weekStart?: string): Promise<TeacherTimetable> {
  return unwrap(
    await supabase.rpc('teaching_get_my_timetable', {
      p_week_start: weekStart ?? null,
    }),
  ) as TeacherTimetable;
}

export async function getStreamTimetableHistory(
  streamId: string,
): Promise<TimetableVersionSummary[]> {
  return unwrap(
    await supabase.rpc('teaching_get_stream_timetable_history', { p_stream_id: streamId }),
  ) as TimetableVersionSummary[];
}

export async function getVersionSlots(versionId: string) {
  return unwrap(
    await supabase.rpc('teaching_get_version_slots', { p_version_id: versionId }),
  ) as Array<{
    slot_id: string;
    day_of_week: number;
    period_index: number;
    subject_id: string;
    subject_name: string;
    subject_code: string;
    subject_color: string;
    teacher_profile_id: string;
    teacher_name: string;
    room_name: string | null;
    substitute: null;
  }>;
}