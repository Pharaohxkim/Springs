import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import * as api from '../api';
import type {
  CreateSubjectPayload,
  CurriculumSubject,
  GradeSubjectMatrix,
  SubjectDetail,
  SubjectListItem,
  UpdateSubjectPatch,
} from '../types';

export function useSubjects(args: api.ListSubjectsArgs) {
  return useOfflineQuery<SubjectListItem[]>({
    queryKey: ['teaching', 'subjects', args],
    queryFn: () => api.listSubjects(args),
    cache: { domain: 'teaching', entity: 'subjects', id: JSON.stringify(args), ttl_s: 3600 },
    staleTime: 60_000,
  });
}

export function useSubject(subjectId: string | undefined) {
  return useQuery<SubjectDetail>({
    queryKey: ['teaching', 'subject', subjectId],
    queryFn: () => api.getSubject(subjectId!),
    enabled: !!subjectId,
    staleTime: 30_000,
  });
}

export function useGradeSubjectMatrix() {
  return useQuery<GradeSubjectMatrix>({
    queryKey: ['teaching', 'matrix'],
    queryFn: () => api.getGradeSubjectMatrix(),
    staleTime: 60_000,
  });
}

export function useCurriculumForStream(streamId: string | null) {
  return useQuery<CurriculumSubject[]>({
    queryKey: ['teaching', 'curriculum', streamId],
    queryFn: () => api.getCurriculumForStream(streamId!),
    enabled: !!streamId,
    staleTime: 60_000,
  });
}

export function useCreateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSubjectPayload) => api.createSubject(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'subjects'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'matrix'] });
    },
  });
}

export function useUpdateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { subjectId: string; patch: UpdateSubjectPatch }) =>
      api.updateSubject(args.subjectId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'subject', vars.subjectId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'subjects'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'matrix'] });
    },
  });
}

export function useSetSubjectActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { subjectId: string; isActive: boolean }) =>
      api.setSubjectActive(args.subjectId, args.isActive),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'subject', vars.subjectId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'subjects'] });
    },
  });
}

export function useSetSubjectGrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.setSubjectGrade>[0]) => api.setSubjectGrade(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'subject', vars.subjectId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'subjects'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'matrix'] });
    },
  });
}

export function useCopyGradeSubjects() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fromGradeId: string; toGradeId: string; merge: boolean }) =>
      api.copyGradeSubjects(args.fromGradeId, args.toGradeId, args.merge),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'matrix'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'subjects'] });
    },
  });
}

export * from './allocations';
export * from './substitutes';
export * from './workload';
export * from './timetable';
export * from './timetable-views';