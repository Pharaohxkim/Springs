import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import * as api from '../api/report-cards';
import type {
  MyChild,
  ReportCardUrlResponse,
  StudentExamResult,
  StudentExamSummary,
  VerifiedReportCard,
} from '../types';

export function useMyStudentId() {
  return useQuery<string | null>({
    queryKey: ['assessment', 'my-student-id'],
    queryFn: () => api.getMyStudentId(),
    staleTime: Infinity,
  });
}

export function useMyChildren() {
  return useQuery<MyChild[]>({
    queryKey: ['assessment', 'my-children'],
    queryFn: () => api.getMyChildren(),
    staleTime: 5 * 60_000,
  });
}

export function useStudentExams(studentId: string | undefined) {
  return useQuery<StudentExamSummary[]>({
    queryKey: ['assessment', 'student-exams', studentId],
    queryFn: () => api.listStudentExams(studentId!),
    enabled: !!studentId,
    staleTime: 30_000,
  });
}

export function useStudentExamResults(studentId: string | undefined, examId: string | undefined) {
  return useQuery<StudentExamResult>({
    queryKey: ['assessment', 'student-exam-results', studentId, examId],
    queryFn: () => api.getStudentExamResults(studentId!, examId!),
    enabled: !!studentId && !!examId,
    staleTime: 30_000,
  });
}

export function useReportCardUrl(instanceId: string | undefined) {
  return useQuery<ReportCardUrlResponse>({
    queryKey: ['assessment', 'report-card-url', instanceId],
    queryFn: () => api.getReportCardUrl(instanceId!),
    enabled: !!instanceId,
    // Poll while not ready
    refetchInterval: (query) =>
      query.state.data?.ready === false ? 3000 : false,
    staleTime: 15_000,
  });
}

export function useSignedReportCardUrl(instanceId: string | undefined) {
  const meta = useReportCardUrl(instanceId);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    if (meta.data?.ready && meta.data.storage_path) {
      api
        .createSignedReportCardUrl(meta.data.storage_path)
        .then((signed) => setUrl(signed))
        .catch((err) => setError((err as Error).message));
    }
  }, [meta.data?.ready, meta.data?.storage_path]);

  return {
    ready: meta.data?.ready ?? false,
    url,
    error,
    isLoading: meta.isLoading,
    refetch: () => {
      void qc.invalidateQueries({ queryKey: ['assessment', 'report-card-url', instanceId] });
      setUrl(null);
    },
  };
}

export function useVerifyReportCard(code: string | undefined) {
  return useQuery<VerifiedReportCard>({
    queryKey: ['assessment', 'verify-report-card', code],
    queryFn: () => api.verifyReportCard(code!),
    enabled: !!code,
    staleTime: 5 * 60_000,
    retry: false,
  });
}