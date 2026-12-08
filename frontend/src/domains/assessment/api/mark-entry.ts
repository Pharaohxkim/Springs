import { supabase } from '@/lib/supabase';
import type {
  EntryDashboardItem,
  EntryData,
  SaveMarksPayloadRow,
  SaveMarksResponse,
  SubmitResponse,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function listEntries(examId: string): Promise<EntryDashboardItem[]> {
  return unwrap(
    await supabase.rpc('assessment_list_entries', { p_exam_id: examId }),
  ) as EntryDashboardItem[];
}

export async function getEntryData(
  examId: string,
  streamId: string,
  subjectId: string,
): Promise<EntryData> {
  return unwrap(
    await supabase.rpc('assessment_get_entry_data', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
    }),
  ) as EntryData;
}

export async function saveMarksBatch(
  examId: string,
  streamId: string,
  subjectId: string,
  sessionId: string,
  marks: SaveMarksPayloadRow[],
): Promise<SaveMarksResponse> {
  return unwrap(
    await supabase.rpc('assessment_save_marks_batch', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
      p_session_id: sessionId,
      p_marks: marks,
    }),
  ) as SaveMarksResponse;
}

export async function submitSubject(
  examId: string,
  streamId: string,
  subjectId: string,
): Promise<SubmitResponse> {
  return unwrap(
    await supabase.rpc('assessment_submit_subject', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
    }),
  ) as SubmitResponse;
}