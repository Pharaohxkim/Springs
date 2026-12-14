import { supabase } from '@/lib/supabase';
import type {
  AttendanceRegisterDetail,
  AttendanceRegisterListPage,
  MyTodayResponse,
  ReopenResponse,
  SaveMarksResponse,
  SaveMarksRow,
  StreamSummaryRow,
  StudentAttendanceSummary,
  SubmitResponse,
} from '../types';
import type { ChildAttendanceSummary } from '../types';
import type {
  PublishSnapshotResponse,
  SnapshotDetail,
  SnapshotReadiness,
  SnapshotVersion,
  SnapshotVersionDetail,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface ListRegistersArgs {
  stream_id?: string | null;
  from_date?: string | null;
  to_date?: string | null;
  status?: string | null;
  limit?: number;
  offset?: number;
}

export async function listRegisters(args: ListRegistersArgs): Promise<AttendanceRegisterListPage> {
  return unwrap(
    await supabase.rpc('attendance_list_registers', {
      p_stream_id: args.stream_id ?? null,
      p_from_date: args.from_date ?? null,
      p_to_date: args.to_date ?? null,
      p_status: args.status ?? null,
      p_limit: args.limit ?? 100,
      p_offset: args.offset ?? 0,
    }),
  ) as AttendanceRegisterListPage;
}

export async function getRegister(
  streamId: string,
  date: string,
): Promise<AttendanceRegisterDetail> {
  return unwrap(
    await supabase.rpc('attendance_get_register', {
      p_stream_id: streamId,
      p_date: date,
    }),
  ) as AttendanceRegisterDetail;
}

export async function getMyToday(): Promise<MyTodayResponse> {
  return unwrap(
    await supabase.rpc('attendance_get_my_today'),
  ) as MyTodayResponse;
}

export async function openRegister(streamId: string, date: string): Promise<AttendanceRegisterDetail> {
  return unwrap(
    await supabase.rpc('attendance_open_register', {
      p_stream_id: streamId,
      p_date: date,
    }),
  ) as AttendanceRegisterDetail;
}

export async function saveMarksBatch(
  registerId: string,
  sessionId: string,
  marks: SaveMarksRow[],
): Promise<SaveMarksResponse> {
  return unwrap(
    await supabase.rpc('attendance_save_marks_batch', {
      p_register_id: registerId,
      p_session_id: sessionId,
      p_marks: marks,
    }),
  ) as SaveMarksResponse;
}

export async function submitRegister(registerId: string): Promise<SubmitResponse> {
  return unwrap(
    await supabase.rpc('attendance_submit_register', { p_register_id: registerId }),
  ) as SubmitResponse;
}

export async function reopenRegister(registerId: string, reason: string): Promise<ReopenResponse> {
  return unwrap(
    await supabase.rpc('attendance_reopen_register', {
      p_register_id: registerId,
      p_reason: reason,
    }),
  ) as ReopenResponse;
}

export async function getStudentSummary(
  studentId: string,
  termId: string,
): Promise<StudentAttendanceSummary> {
  return unwrap(
    await supabase.rpc('attendance_get_student_summary', {
      p_student_id: studentId,
      p_term_id: termId,
    }),
  ) as StudentAttendanceSummary;
}

export async function getStreamSummary(
  streamId: string,
  termId: string,
): Promise<StreamSummaryRow[]> {
  return unwrap(
    await supabase.rpc('attendance_get_stream_summary', {
      p_stream_id: streamId,
      p_term_id: termId,
    }),
  ) as StreamSummaryRow[];
}


export async function getCurrentTermId(): Promise<string | null> {
  return unwrap(await supabase.rpc('attendance_current_term_id')) as string | null;
}

export async function getStudentDailyTrail(
  studentId: string,
  fromDate: string,
  toDate: string,
): Promise<DailyTrailEntry[]> {
  return unwrap(
    await supabase.rpc('attendance_get_student_daily_trail', {
      p_student_id: studentId,
      p_from_date: fromDate,
      p_to_date: toDate,
    }),
  ) as DailyTrailEntry[];
}

export async function getMyChildrenAttendance(termId: string): Promise<ChildAttendanceSummary[]> {
  return unwrap(
    await supabase.rpc('attendance_get_my_children_attendance', {
      p_term_id: termId,
    }),
  ) as ChildAttendanceSummary[];
}

export async function getSnapshotReadiness(termId: string): Promise<SnapshotReadiness> {
  return unwrap(
    await supabase.rpc('attendance_snapshot_readiness', { p_term_id: termId }),
  ) as SnapshotReadiness;
}

export async function publishTermSnapshot(termId: string): Promise<PublishSnapshotResponse> {
  return unwrap(
    await supabase.rpc('attendance_publish_term_snapshot', { p_term_id: termId }),
  ) as PublishSnapshotResponse;
}

export async function listSnapshots(termId: string): Promise<SnapshotVersion[]> {
  return unwrap(
    await supabase.rpc('attendance_list_snapshots', { p_term_id: termId }),
  ) as SnapshotVersion[];
}

export async function getSnapshotVersion(
  termId: string,
  versionNumber: number,
): Promise<SnapshotVersionDetail> {
  return unwrap(
    await supabase.rpc('attendance_get_snapshot_version', {
      p_term_id: termId,
      p_version_number: versionNumber,
    }),
  ) as SnapshotVersionDetail;
}

export async function getSnapshot(
  studentId: string,
  termId: string,
): Promise<SnapshotDetail | null> {
  return unwrap(
    await supabase.rpc('attendance_get_snapshot', {
      p_student_id: studentId,
      p_term_id: termId,
    }),
  ) as SnapshotDetail | null;
}