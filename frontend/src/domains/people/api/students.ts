import { supabase } from '@/lib/supabase';
import type {
  AlumniPage,
  BulkTransferResult,
  CreateStudentPayload,
  HistoryEntry,
  StudentAccountCandidate,
  StudentScheduleContext,
  StudentDetail,
  StudentListPage,
  UpdateStudentPatch,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface ListStudentsArgs {
  search?: string;
  stream_id?: string | null;
  grade_id?: string | null;
  status?: string | null;
  include_exited?: boolean;
  limit?: number;
  offset?: number;
}

export interface StudentOverviewCounts {
  active: number;
  suspended: number;
}

export async function getStudentOverviewCounts(): Promise<StudentOverviewCounts> {
  const [active, suspended] = await Promise.all([
    listStudents({ status: 'active', include_exited: false, limit: 1, offset: 0 }),
    listStudents({ status: 'suspended', include_exited: false, limit: 1, offset: 0 }),
  ]);

  return {
    active: active.total,
    suspended: suspended.total,
  };
}

export async function listStudents(args: ListStudentsArgs): Promise<StudentListPage> {
  return unwrap(
    await supabase.rpc('people_list_students', {
      p_search: args.search ?? null,
      p_stream_id: args.stream_id ?? null,
      p_grade_id: args.grade_id ?? null,
      p_status: args.status ?? null,
      p_include_exited: args.include_exited ?? false,
      p_limit: args.limit ?? 50,
      p_offset: args.offset ?? 0,
    }),
  ) as StudentListPage;
}

export interface ListAlumniArgs {
  search?: string;
  exit_year?: number | null;
  limit?: number;
  offset?: number;
}

export async function listAlumni(args: ListAlumniArgs): Promise<AlumniPage> {
  return unwrap(
    await supabase.rpc('people_list_alumni', {
      p_search: args.search ?? null,
      p_exit_year: args.exit_year ?? null,
      p_limit: args.limit ?? 50,
      p_offset: args.offset ?? 0,
    }),
  ) as AlumniPage;
}

export async function getStudent(studentId: string): Promise<StudentDetail> {
  return unwrap(
    await supabase.rpc('people_get_student', { p_student_id: studentId }),
  ) as StudentDetail;
}

export async function getMyStudentScheduleContext(): Promise<StudentScheduleContext | null> {
  return unwrap<StudentScheduleContext | null>(
    await supabase.rpc('people_get_my_student_schedule_context'),
  );
}

export async function listStudentAccountCandidates(
  studentId: string,
): Promise<StudentAccountCandidate[]> {
  return unwrap(
    await supabase.rpc('people_list_student_account_candidates', {
      p_student_id: studentId,
    }),
  ) as StudentAccountCandidate[];
}

export async function setStudentAccount(args: {
  studentId: string;
  profileId: string | null;
}): Promise<void> {
  unwrap(
    await supabase.rpc('people_set_student_account', {
      p_student_id: args.studentId,
      p_profile_id: args.profileId,
    }),
  );
}

export async function getStudentHistory(studentId: string): Promise<HistoryEntry[]> {
  return unwrap(
    await supabase.rpc('people_get_student_history', { p_student_id: studentId }),
  ) as HistoryEntry[];
}

export async function getNextAdmissionNumber(): Promise<string> {
  return unwrap(await supabase.rpc('people_next_admission_number')) as string;
}

export async function createStudent(payload: CreateStudentPayload): Promise<string> {
  return unwrap(
    await supabase.rpc('people_create_student', { p_payload: payload }),
  ) as string;
}

export async function updateStudent(
  studentId: string,
  patch: UpdateStudentPatch,
): Promise<void> {
  unwrap(
    await supabase.rpc('people_update_student', {
      p_student_id: studentId,
      p_patch: patch,
    }),
  );
}

export async function transferStudent(args: {
  studentId: string;
  toStreamId: string;
  effectiveDate: string;
  reason: string;
}): Promise<void> {
  unwrap(
    await supabase.rpc('people_transfer_student', {
      p_student_id: args.studentId,
      p_to_stream_id: args.toStreamId,
      p_effective_date: args.effectiveDate,
      p_reason: args.reason,
    }),
  );
}

export async function bulkTransferStudents(args: {
  studentIds: string[];
  toStreamId: string;
  effectiveDate: string;
  reason: string;
}): Promise<BulkTransferResult> {
  return unwrap(
    await supabase.rpc('people_bulk_transfer_students', {
      p_student_ids: args.studentIds,
      p_to_stream_id: args.toStreamId,
      p_effective_date: args.effectiveDate,
      p_reason: args.reason,
    }),
  ) as BulkTransferResult;
}

export async function changeStudentStatus(args: {
  studentId: string;
  newStatus: string;
  effectiveDate: string;
  reason: string;
}): Promise<void> {
  unwrap(
    await supabase.rpc('people_change_student_status', {
      p_student_id: args.studentId,
      p_new_status: args.newStatus,
      p_effective_date: args.effectiveDate,
      p_reason: args.reason,
    }),
  );
}

export async function setStudentPhoto(studentId: string, path: string | null): Promise<void> {
  unwrap(
    await supabase.rpc('people_set_student_photo', {
      p_student_id: studentId,
      p_photo_path: path ?? '',
    }),
  );
}