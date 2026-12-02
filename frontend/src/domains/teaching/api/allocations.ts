import { supabase } from '@/lib/supabase';
import type {
  AllocationDetail,
  AllocationListResult,
  BulkAllocateResult,
  CloneAllocationsResult,
  EligibleTeacher,
  StreamAllocationSummary,
  TeacherAllocationView,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface ListAllocationsArgs {
  year_id?: string | null;
  grade_id?: string | null;
  stream_id?: string | null;
  subject_id?: string | null;
  teacher_id?: string | null;
  active?: boolean | null;
}

export async function listEligibleTeachers(): Promise<EligibleTeacher[]> {
  return unwrap(
    await supabase.rpc('teaching_list_eligible_teachers'),
  ) as EligibleTeacher[];
}

export async function listAllocations(args: ListAllocationsArgs): Promise<AllocationListResult> {
  return unwrap(
    await supabase.rpc('teaching_list_allocations', {
      p_year_id: args.year_id ?? null,
      p_grade_id: args.grade_id ?? null,
      p_stream_id: args.stream_id ?? null,
      p_subject_id: args.subject_id ?? null,
      p_teacher_id: args.teacher_id ?? null,
      p_active: args.active ?? true,
    }),
  ) as AllocationListResult;
}

export async function getStreamAllocationSummary(streamId: string): Promise<StreamAllocationSummary> {
  return unwrap(
    await supabase.rpc('teaching_get_stream_allocation_summary', { p_stream_id: streamId }),
  ) as StreamAllocationSummary;
}

export async function getTeacherAllocations(teacherProfileId: string): Promise<TeacherAllocationView> {
  return unwrap(
    await supabase.rpc('teaching_get_teacher_allocations', {
      p_teacher_profile_id: teacherProfileId,
    }),
  ) as TeacherAllocationView;
}

export async function getAllocation(allocationId: string): Promise<AllocationDetail> {
  return unwrap(
    await supabase.rpc('teaching_get_allocation', { p_allocation_id: allocationId }),
  ) as AllocationDetail;
}

export async function createAllocation(args: {
  streamId: string;
  subjectId: string;
  teacherProfileId: string;
  periodsPerWeek: number;
}): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_create_allocation', {
      p_stream_id: args.streamId,
      p_subject_id: args.subjectId,
      p_teacher_profile_id: args.teacherProfileId,
      p_periods_per_week: args.periodsPerWeek,
    }),
  ) as string;
}

export async function updateAllocation(args: {
  allocationId: string;
  teacherProfileId?: string;
  periodsPerWeek?: number;
}): Promise<void> {
  const patch: Record<string, unknown> = {};
  if (args.teacherProfileId !== undefined) patch.teacher_profile_id = args.teacherProfileId;
  if (args.periodsPerWeek !== undefined) patch.periods_per_week = args.periodsPerWeek;
  unwrap(
    await supabase.rpc('teaching_update_allocation', {
      p_allocation_id: args.allocationId,
      p_patch: patch,
    }),
  );
}

export async function setAllocationActive(allocationId: string, isActive: boolean): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_set_allocation_active', {
      p_allocation_id: allocationId,
      p_is_active: isActive,
    }),
  );
}

export async function bulkAllocate(
  streamId: string,
  rows: Array<{ subject_id: string; teacher_profile_id: string; periods_per_week: number }>,
): Promise<BulkAllocateResult> {
  return unwrap(
    await supabase.rpc('teaching_bulk_allocate', {
      p_stream_id: streamId,
      p_rows: rows,
    }),
  ) as BulkAllocateResult;
}

export async function cloneAllocations(
  fromYearId: string,
  toYearId: string,
): Promise<CloneAllocationsResult> {
  return unwrap(
    await supabase.rpc('teaching_clone_allocations', {
      p_from_year_id: fromYearId,
      p_to_year_id: toYearId,
    }),
  ) as CloneAllocationsResult;
}