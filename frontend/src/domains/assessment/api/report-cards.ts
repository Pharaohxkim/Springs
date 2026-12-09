import { supabase } from '@/lib/supabase';
import type {
  MyChild,
  ReportCardUrlResponse,
  StudentExamResult,
  StudentExamSummary,
  VerifiedReportCard,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function getMyStudentId(): Promise<string | null> {
  return unwrap(await supabase.rpc('assessment_get_my_student_id')) as string | null;
}

export async function getMyChildren(): Promise<MyChild[]> {
  return unwrap(await supabase.rpc('assessment_get_my_children')) as MyChild[];
}

export async function listStudentExams(studentId: string): Promise<StudentExamSummary[]> {
  return unwrap(
    await supabase.rpc('assessment_list_student_exams', { p_student_id: studentId }),
  ) as StudentExamSummary[];
}

export async function getStudentExamResults(
  studentId: string,
  examId: string,
): Promise<StudentExamResult> {
  return unwrap(
    await supabase.rpc('assessment_get_student_exam_results', {
      p_student_id: studentId,
      p_exam_id: examId,
    }),
  ) as StudentExamResult;
}

export async function getReportCardUrl(instanceId: string): Promise<ReportCardUrlResponse> {
  return unwrap(
    await supabase.rpc('assessment_get_report_card_url', { p_instance_id: instanceId }),
  ) as ReportCardUrlResponse;
}

export async function verifyReportCard(code: string): Promise<VerifiedReportCard> {
  return unwrap(
    await supabase.rpc('assessment_verify_report_card', { p_code: code }),
  ) as VerifiedReportCard;
}

export async function createSignedReportCardUrl(storagePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('suzzie-springs-documents')
    .createSignedUrl(storagePath, 3600);
  if (error) throw new Error(error.message);
  return data?.signedUrl ?? null;
}