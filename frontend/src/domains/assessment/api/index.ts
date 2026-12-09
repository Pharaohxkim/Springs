import { supabase } from '@/lib/supabase';
import type {
  AssessmentSettings,
  CurrentExam,
  ExamDetail,
  ExamListPage,
  GradeScale,
  GradeScaleBand,
  GradeScaleDetail,
  EligibleMarker,
  EligibleReviewer,
  ExamStreamRow,
  ReadinessResult,
  StateTransitionResult,
} from '../types';

import type {
  ExamVersionSummary,
  PublishResult,
  ReopenResult,
  ReviewDetail,
  ReviewQueueCell,
  VersionSnapshot,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---- Grade scales ----

export async function listGradeScales(): Promise<GradeScale[]> {
  return unwrap(await supabase.rpc('assessment_list_grade_scales')) as GradeScale[];
}

export async function getGradeScale(id: string): Promise<GradeScaleDetail> {
  return unwrap(await supabase.rpc('assessment_get_grade_scale', { p_id: id })) as GradeScaleDetail;
}

export interface CreateScaleBandInput {
  label: string;
  min_percentage: number;
  max_percentage: number;
  points: number;
  sort_order: number;
}

export async function createGradeScale(
  name: string,
  description: string | null,
  bands: CreateScaleBandInput[],
): Promise<string> {
  return unwrap(
    await supabase.rpc('assessment_create_grade_scale', {
      p_name: name,
      p_description: description,
      p_bands: bands,
    }),
  ) as string;
}

export async function updateGradeScale(
  id: string,
  name: string,
  description: string | null,
  bands: CreateScaleBandInput[],
): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_update_grade_scale', {
      p_id: id,
      p_name: name,
      p_description: description,
      p_bands: bands,
    }),
  );
}

export async function setDefaultGradeScale(id: string): Promise<void> {
  unwrap(await supabase.rpc('assessment_set_default_grade_scale', { p_id: id }));
}

// ---- Settings ----

export async function getAssessmentSettings(): Promise<AssessmentSettings> {
  return unwrap(await supabase.rpc('assessment_get_settings')) as AssessmentSettings;
}

export async function updateAssessmentSettings(patch: Record<string, unknown>): Promise<void> {
  unwrap(await supabase.rpc('assessment_update_settings', { p_patch: patch }));
}

// ---- Exams ----

export interface ListExamsArgs {
  year_id?: string | null;
  term_id?: string | null;
  exam_type?: string | null;
  status?: string | null;
  include_inactive?: boolean;
  limit?: number;
  offset?: number;
}

export async function listExams(args: ListExamsArgs): Promise<ExamListPage> {
  return unwrap(
    await supabase.rpc('assessment_list_exams', {
      p_year_id: args.year_id ?? null,
      p_term_id: args.term_id ?? null,
      p_exam_type: args.exam_type ?? null,
      p_status: args.status ?? null,
      p_include_inactive: args.include_inactive ?? false,
      p_limit: args.limit ?? 100,
      p_offset: args.offset ?? 0,
    }),
  ) as ExamListPage;
}

export async function getExam(id: string): Promise<ExamDetail> {
  return unwrap(await supabase.rpc('assessment_get_exam', { p_id: id })) as ExamDetail;
}

export async function createExam(
  termId: string,
  name: string,
  examType: string,
  sequence: number,
): Promise<string> {
  return unwrap(
    await supabase.rpc('assessment_create_exam', {
      p_term_id: termId,
      p_name: name,
      p_exam_type: examType,
      p_sequence: sequence,
    }),
  ) as string;
}

export async function updateExam(id: string, patch: Record<string, unknown>): Promise<void> {
  unwrap(await supabase.rpc('assessment_update_exam', { p_id: id, p_patch: patch }));
}

export async function deactivateExam(id: string, reason: string): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_deactivate_exam', {
      p_id: id,
      p_reason: reason,
    }),
  );
}

export async function reactivateExam(id: string, reason: string): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_reactivate_exam', {
      p_id: id,
      p_reason: reason,
    }),
  );
}

export async function getCurrentExam(): Promise<CurrentExam | null> {
  return unwrap(await supabase.rpc('assessment_get_current_exam')) as CurrentExam | null;
}

export async function transitionExam(
  examId: string,
  toStatus: string,
  reason: string | null,
): Promise<StateTransitionResult> {
  return unwrap(
    await supabase.rpc('assessment_transition_exam', {
      p_exam_id: examId,
      p_to_status: toStatus,
      p_reason: reason,
    }),
  ) as StateTransitionResult;
}

export async function seedExamData(examId: string): Promise<{
  streams_added: number;
  subjects_added: number;
  status_rows_added: number;
}> {
  return unwrap(
    await supabase.rpc('assessment_seed_exam_data', { p_exam_id: examId }),
  ) as { streams_added: number; subjects_added: number; status_rows_added: number };
}

// ---- Exam streams ----

export async function listExamStreams(examId: string): Promise<ExamStreamRow[]> {
  return unwrap(
    await supabase.rpc('assessment_list_exam_streams', { p_exam_id: examId }),
  ) as ExamStreamRow[];
}

export async function listEligibleMarkers(examId: string): Promise<EligibleMarker[]> {
  return unwrap(
    await supabase.rpc('assessment_list_eligible_markers', { p_exam_id: examId }),
  ) as EligibleMarker[];
}

export async function listEligibleReviewers(): Promise<EligibleReviewer[]> {
  return unwrap(
    await supabase.rpc('assessment_list_eligible_reviewers'),
  ) as EligibleReviewer[];
}

export async function assignMarker(
  examStreamId: string,
  markerProfileId: string,
  allowDual: boolean,
): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_assign_marker', {
      p_exam_stream_id: examStreamId,
      p_marker_profile_id: markerProfileId,
      p_allow_dual: allowDual,
    }),
  );
}

export async function unassignMarker(examStreamId: string): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_unassign_marker', { p_exam_stream_id: examStreamId }),
  );
}

export async function assignReviewer(
  examStreamId: string,
  reviewerProfileId: string | null,
): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_assign_reviewer', {
      p_exam_stream_id: examStreamId,
      p_reviewer_profile_id: reviewerProfileId,
    }),
  );
}

// ---- Readiness ----

export async function evaluateExamReadiness(
  examId: string,
  phase: 'close' | 'open',
): Promise<ReadinessResult> {
  return unwrap(
    await supabase.rpc('assessment_evaluate_exam_readiness', {
      p_exam_id: examId,
      p_phase: phase,
    }),
  ) as ReadinessResult;
}

// ---- Review ----

export async function listReviewQueue(examId: string): Promise<ReviewQueueCell[]> {
  return unwrap(
    await supabase.rpc('assessment_list_review_queue', { p_exam_id: examId }),
  ) as ReviewQueueCell[];
}

export async function getReviewDetail(
  examId: string,
  streamId: string,
  subjectId: string,
): Promise<ReviewDetail> {
  return unwrap(
    await supabase.rpc('assessment_get_review_detail', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
    }),
  ) as ReviewDetail;
}

export async function approveSubject(
  examId: string,
  streamId: string,
  subjectId: string,
): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_approve_subject', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
    }),
  );
}

export async function returnSubject(
  examId: string,
  streamId: string,
  subjectId: string,
  reason: string,
): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_return_subject', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
      p_reason: reason,
    }),
  );
}

export async function waiveSubject(
  examId: string,
  streamId: string,
  subjectId: string,
  reason: string,
): Promise<void> {
  unwrap(
    await supabase.rpc('assessment_waive_subject', {
      p_exam_id: examId,
      p_stream_id: streamId,
      p_subject_id: subjectId,
      p_reason: reason,
    }),
  );
}

// ---- Versions ----

export async function listVersions(examId: string): Promise<ExamVersionSummary[]> {
  return unwrap(
    await supabase.rpc('assessment_list_versions', { p_exam_id: examId }),
  ) as ExamVersionSummary[];
}

export async function getVersionSnapshot(versionId: string): Promise<VersionSnapshot> {
  return unwrap(
    await supabase.rpc('assessment_get_version_snapshot', { p_version_id: versionId }),
  ) as VersionSnapshot;
}

// ---- Publish / Reopen ----

export async function publishExam(examId: string, notes: string | null): Promise<PublishResult> {
  return unwrap(
    await supabase.rpc('assessment_publish_exam', {
      p_exam_id: examId,
      p_notes: notes,
    }),
  ) as PublishResult;
}

export async function reopenExam(examId: string, reason: string): Promise<ReopenResult> {
  return unwrap(
    await supabase.rpc('assessment_reopen_exam', {
      p_exam_id: examId,
      p_reason: reason,
    }),
  ) as ReopenResult;
}

// Export type re-export
export type { GradeScaleBand };
