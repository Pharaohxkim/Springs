import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import * as api from '../api';
import type {
  AssessmentSettings,
  CurrentExam,
  ExamDetail,
  ExamListPage,
  GradeScale,
  GradeScaleDetail,
} from '../types';

import type {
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

// ---- Grade scales ----

export function useGradeScales() {
  return useOfflineQuery<GradeScale[]>({
    queryKey: ['assessment', 'grade-scales'],
    queryFn: () => api.listGradeScales(),
    cache: { domain: 'assessment', entity: 'grade_scales', id: 'all', ttl_s: 3600 },
    staleTime: 60_000,
  });
}

export function useGradeScale(id: string | undefined) {
  return useQuery<GradeScaleDetail>({
    queryKey: ['assessment', 'grade-scale', id],
    queryFn: () => api.getGradeScale(id!),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCreateGradeScale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { name: string; description: string | null; bands: api.CreateScaleBandInput[] }) =>
      api.createGradeScale(args.name, args.description, args.bands),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assessment', 'grade-scales'] }),
  });
}

export function useUpdateGradeScale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      name: string;
      description: string | null;
      bands: api.CreateScaleBandInput[];
    }) => api.updateGradeScale(args.id, args.name, args.description, args.bands),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'grade-scale', vars.id] });
      qc.invalidateQueries({ queryKey: ['assessment', 'grade-scales'] });
    },
  });
}

export function useSetDefaultGradeScale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.setDefaultGradeScale(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'grade-scales'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'settings'] });
    },
  });
}

// ---- Settings ----

export function useAssessmentSettings() {
  return useOfflineQuery<AssessmentSettings>({
    queryKey: ['assessment', 'settings'],
    queryFn: () => api.getAssessmentSettings(),
    cache: { domain: 'assessment', entity: 'settings', id: '1', ttl_s: 3600 },
    staleTime: 60_000,
  });
}

export function useUpdateAssessmentSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Record<string, unknown>) => api.updateAssessmentSettings(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'settings'] });
    },
  });
}

// ---- Exams ----

export function useExams(args: api.ListExamsArgs) {
  return useOfflineQuery<ExamListPage>({
    queryKey: ['assessment', 'exams', args],
    queryFn: () => api.listExams(args),
    cache: {
      domain: 'assessment',
      entity: 'exams',
      id: JSON.stringify(args),
      ttl_s: 600,
    },
    staleTime: 30_000,
  });
}

export function useExam(id: string | undefined) {
  return useQuery<ExamDetail>({
    queryKey: ['assessment', 'exam', id],
    queryFn: () => api.getExam(id!),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCurrentExam() {
  return useOfflineQuery<CurrentExam | null>({
    queryKey: ['assessment', 'current-exam'],
    queryFn: () => api.getCurrentExam(),
    cache: { domain: 'assessment', entity: 'current_exam', id: 'current', ttl_s: 600 },
    staleTime: 30_000,
  });
}

export function useCreateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { termId: string; name: string; examType: string; sequence: number }) =>
      api.createExam(args.termId, args.name, args.examType, args.sequence),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
    },
  });
}

export function useUpdateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; patch: Record<string, unknown> }) =>
      api.updateExam(args.id, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam', vars.id] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'current-exam'] });
    },
  });
}

export function useDeactivateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; reason: string }) =>
      api.deactivateExam(args.id, args.reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
    },
  });
}

export function useReactivateExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; reason: string }) =>
      api.reactivateExam(args.id, args.reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
    },
  });
}

export function useExamStreams(examId: string | undefined) {
  return useQuery<ExamStreamRow[]>({
    queryKey: ['assessment', 'exam-streams', examId],
    queryFn: () => api.listExamStreams(examId!),
    enabled: !!examId,
    staleTime: 15_000,
  });
}

export function useEligibleMarkers(examId: string | undefined) {
  return useQuery<EligibleMarker[]>({
    queryKey: ['assessment', 'eligible-markers', examId],
    queryFn: () => api.listEligibleMarkers(examId!),
    enabled: !!examId,
    staleTime: 30_000,
  });
}

export function useEligibleReviewers() {
  return useQuery<EligibleReviewer[]>({
    queryKey: ['assessment', 'eligible-reviewers'],
    queryFn: () => api.listEligibleReviewers(),
    staleTime: 60_000,
  });
}

export function useAssignMarker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { examStreamId: string; markerProfileId: string; allowDual: boolean }) =>
      api.assignMarker(args.examStreamId, args.markerProfileId, args.allowDual),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam-streams'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'eligible-markers'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exam'] });
    },
  });
}

export function useUnassignMarker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (examStreamId: string) => api.unassignMarker(examStreamId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam-streams'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'eligible-markers'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exam'] });
    },
  });
}

export function useAssignReviewer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { examStreamId: string; reviewerProfileId: string | null }) =>
      api.assignReviewer(args.examStreamId, args.reviewerProfileId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam-streams'] });
    },
  });
}

export function useTransitionExam() {
  const qc = useQueryClient();
  return useMutation<StateTransitionResult, Error, { examId: string; toStatus: string; reason: string | null }>({
    mutationFn: (args) => api.transitionExam(args.examId, args.toStatus, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam', vars.examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'current-exam'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exam-streams'] });
    },
  });
}

export function useSeedExamData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (examId: string) => api.seedExamData(examId),
    onSuccess: (_, examId) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam', examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exam-streams', examId] });
    },
  });
}

export function useExamReadiness(examId: string | undefined, phase: 'close' | 'open') {
  return useQuery<ReadinessResult>({
    queryKey: ['assessment', 'readiness', examId, phase],
    queryFn: () => api.evaluateExamReadiness(examId!, phase),
    enabled: !!examId,
    staleTime: 15_000,
  });
}

// Append to hooks/index.ts: FOR student exam results and report cards

export {
  useEntryDashboard,
  useEntryData,
  useSaveMarksBatch,
  useSubmitSubject,
  useEntrySessionId,
  useOnlineStatus,
} from './mark-entry';
export type { SaveMarksInput } from './mark-entry';


export function useReviewQueue(examId: string | undefined) {
  return useQuery<ReviewQueueCell[]>({
    queryKey: ['assessment', 'review-queue', examId],
    queryFn: () => api.listReviewQueue(examId!),
    enabled: !!examId,
    staleTime: 15_000,
  });
}

export function useReviewDetail(
  examId: string | undefined,
  streamId: string | undefined,
  subjectId: string | undefined,
) {
  return useQuery<ReviewDetail>({
    queryKey: ['assessment', 'review-detail', examId, streamId, subjectId],
    queryFn: () => api.getReviewDetail(examId!, streamId!, subjectId!),
    enabled: !!examId && !!streamId && !!subjectId,
    staleTime: 15_000,
  });
}

export function useApproveSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { examId: string; streamId: string; subjectId: string }) =>
      api.approveSubject(args.examId, args.streamId, args.subjectId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'review-queue', vars.examId] });
      qc.invalidateQueries({
        queryKey: ['assessment', 'review-detail', vars.examId, vars.streamId, vars.subjectId],
      });
      qc.invalidateQueries({ queryKey: ['assessment', 'exam', vars.examId] });
    },
  });
}

export function useReturnSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { examId: string; streamId: string; subjectId: string; reason: string }) =>
      api.returnSubject(args.examId, args.streamId, args.subjectId, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'review-queue', vars.examId] });
      qc.invalidateQueries({
        queryKey: ['assessment', 'review-detail', vars.examId, vars.streamId, vars.subjectId],
      });
    },
  });
}

export function useWaiveSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { examId: string; streamId: string; subjectId: string; reason: string }) =>
      api.waiveSubject(args.examId, args.streamId, args.subjectId, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'review-queue', vars.examId] });
      qc.invalidateQueries({
        queryKey: ['assessment', 'review-detail', vars.examId, vars.streamId, vars.subjectId],
      });
    },
  });
}

export function useVersions(examId: string | undefined) {
  return useQuery<ExamVersionSummary[]>({
    queryKey: ['assessment', 'versions', examId],
    queryFn: () => api.listVersions(examId!),
    enabled: !!examId,
    staleTime: 30_000,
  });
}

export function useVersionSnapshot(versionId: string | undefined) {
  return useQuery<VersionSnapshot>({
    queryKey: ['assessment', 'version-snapshot', versionId],
    queryFn: () => api.getVersionSnapshot(versionId!),
    enabled: !!versionId,
    staleTime: 60_000,
  });
}

export function usePublishExam() {
  const qc = useQueryClient();
  return useMutation<PublishResult, Error, { examId: string; notes: string | null }>({
    mutationFn: (args) => api.publishExam(args.examId, args.notes),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam', vars.examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'current-exam'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'versions', vars.examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'review-queue', vars.examId] });
    },
  });
}

export function useReopenExam() {
  const qc = useQueryClient();
  return useMutation<ReopenResult, Error, { examId: string; reason: string }>({
    mutationFn: (args) => api.reopenExam(args.examId, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['assessment', 'exam', vars.examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exams'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'current-exam'] });
      qc.invalidateQueries({ queryKey: ['assessment', 'versions', vars.examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'entries'] });
    },
  });
}

// Append: Final part, for student exam results and report cards

export {
  useMyStudentId,
  useMyChildren,
  useStudentExams,
  useStudentExamResults,
  useReportCardUrl,
  useSignedReportCardUrl,
  useVerifyReportCard,
} from './report-cards';