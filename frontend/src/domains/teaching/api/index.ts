import { supabase } from '@/lib/supabase';
import type {
  CreateSubjectPayload,
  CurriculumSubject,
  GradeSubjectMatrix,
  SubjectDetail,
  SubjectGradeAssignment,
  SubjectListItem,
  UpdateSubjectPatch,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface ListSubjectsArgs {
  search?: string;
  grade_id?: string | null;
  academic_only?: boolean | null;
  include_inactive?: boolean;
}

export async function listSubjects(args: ListSubjectsArgs): Promise<SubjectListItem[]> {
  return unwrap(
    await supabase.rpc('teaching_list_subjects', {
      p_search: args.search ?? null,
      p_grade_id: args.grade_id ?? null,
      p_academic_only: args.academic_only ?? null,
      p_include_inactive: args.include_inactive ?? false,
    }),
  ) as SubjectListItem[];
}

export async function getSubject(subjectId: string): Promise<SubjectDetail> {
  return unwrap(
    await supabase.rpc('teaching_get_subject', { p_subject_id: subjectId }),
  ) as SubjectDetail;
}

export async function getGradeSubjectMatrix(): Promise<GradeSubjectMatrix> {
  return unwrap(await supabase.rpc('teaching_list_grade_subject_matrix')) as GradeSubjectMatrix;
}

export async function getCurriculumForStream(streamId: string): Promise<CurriculumSubject[]> {
  return unwrap(
    await supabase.rpc('teaching_get_curriculum_for_stream', { p_stream_id: streamId }),
  ) as CurriculumSubject[];
}

export async function createSubject(payload: CreateSubjectPayload): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_create_subject', {
      p_code: payload.code,
      p_name: payload.name,
      p_description: payload.description ?? null,
      p_color: payload.color ?? null,
      p_is_academic: payload.is_academic ?? true,
    }),
  ) as string;
}

export async function updateSubject(subjectId: string, patch: UpdateSubjectPatch): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_update_subject', {
      p_subject_id: subjectId,
      p_patch: patch,
    }),
  );
}

export async function setSubjectActive(subjectId: string, isActive: boolean): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_set_subject_active', {
      p_subject_id: subjectId,
      p_is_active: isActive,
    }),
  );
}

export async function setSubjectGrade(args: {
  subjectId: string;
  gradeId: string;
  isAssigned: boolean;
  periodsPerWeek?: number | null;
  isOptional?: boolean | null;
}): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_set_subject_grade', {
      p_subject_id: args.subjectId,
      p_grade_id: args.gradeId,
      p_is_assigned: args.isAssigned,
      p_periods_per_week: args.periodsPerWeek ?? null,
      p_is_optional: args.isOptional ?? null,
    }),
  );
}

export async function copyGradeSubjects(
  fromGradeId: string,
  toGradeId: string,
  merge: boolean,
): Promise<number> {
  const result = unwrap(
    await supabase.rpc('teaching_copy_grade_subjects', {
      p_from_grade_id: fromGradeId,
      p_to_grade_id: toGradeId,
      p_merge: merge,
    }),
  ) as { copied: number };
  return result.copied;
}

export type { SubjectGradeAssignment };