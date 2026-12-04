import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import * as api from '../api/students';
import type {
  AlumniPage,
  BulkTransferResult,
  CreateStudentPayload,
  HistoryEntry,
  StudentDetail,
  StudentListPage,
  StudentScheduleContext,
  UpdateStudentPatch,
} from '../types';

export interface StudentFilters {
  search: string;
  stream_id: string | null;
  grade_id: string | null;
  status: string | null;
  include_exited: boolean;
}

export function useStudentOverviewCounts() {
  return useQuery({
    queryKey: ['people', 'students', 'overview-counts'],
    queryFn: () => api.getStudentOverviewCounts(),
    staleTime: 60_000,
  });
}

const STUDENT_LIST_PAGE_SIZE = 50;

export function useStudentsInfinite(filters: StudentFilters) {
  return useInfiniteQuery<StudentListPage>({
    queryKey: ['people', 'students', filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.listStudents({
        ...filters,
        limit: STUDENT_LIST_PAGE_SIZE,
        offset: pageParam as number,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.items.length, 0);
      if (loaded >= lastPage.total) return undefined;
      return lastPage.offset + lastPage.items.length;
    },
    staleTime: 30_000,
  });
}

export function useStudent(studentId: string | undefined) {
  return useQuery<StudentDetail>({
    queryKey: ['people', 'student', studentId],
    queryFn: () => api.getStudent(studentId!),
    enabled: !!studentId,
    staleTime: 30_000,
  });
}

export function useMyStudentScheduleContext() {
  return useQuery<StudentScheduleContext | null>({
    queryKey: ['people', 'my-student-schedule-context'],
    queryFn: () => api.getMyStudentScheduleContext(),
    staleTime: 60_000,
  });
}

export function useStudentAccountCandidates(studentId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['people', 'student-account-candidates', studentId],
    queryFn: () => {
      if (!studentId) throw new Error('Student ID is required.');
      return api.listStudentAccountCandidates(studentId);
    },
    enabled: !!studentId && enabled,
    staleTime: 15_000,
  });
}

export function useSetStudentAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { studentId: string; profileId: string | null }) =>
      api.setStudentAccount(args),
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: ['people', 'student', vars.studentId] });
      void qc.invalidateQueries({
        queryKey: ['people', 'student-account-candidates', vars.studentId],
      });
    },
  });
}

export function useStudentHistory(studentId: string | undefined) {
  return useQuery<HistoryEntry[]>({
    queryKey: ['people', 'student-history', studentId],
    queryFn: () => api.getStudentHistory(studentId!),
    enabled: !!studentId,
    staleTime: 30_000,
  });
}

export function useAlumniInfinite(args: { search: string; exit_year: number | null }) {
  return useInfiniteQuery<AlumniPage>({
    queryKey: ['people', 'alumni', args],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.listAlumni({
        ...args,
        limit: STUDENT_LIST_PAGE_SIZE,
        offset: pageParam as number,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.items.length, 0);
      if (loaded >= lastPage.total) return undefined;
      return lastPage.offset + lastPage.items.length;
    },
    staleTime: 60_000,
  });
}

export function useNextAdmissionNumber(enabled: boolean) {
  return useOfflineQuery<string>({
    queryKey: ['people', 'next-admission'],
    queryFn: () => api.getNextAdmissionNumber(),
    cache: {
      domain: 'people',
      entity: 'next_admission',
      id: 'singleton',
      ttl_s: 60,
    },
    staleTime: 30_000,
    enabled,
  });
}

export function useCreateStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStudentPayload) => api.createStudent(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
      qc.invalidateQueries({ queryKey: ['people', 'alumni'] });
      qc.invalidateQueries({ queryKey: ['people', 'next-admission'] });
    },
  });
}

export function useUpdateStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { studentId: string; patch: UpdateStudentPatch }) =>
      api.updateStudent(args.studentId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
      qc.invalidateQueries({ queryKey: ['people', 'student-history', vars.studentId] });
    },
  });
}

export function useTransferStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.transferStudent>[0]) =>
      api.transferStudent(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
      qc.invalidateQueries({ queryKey: ['people', 'student-history', vars.studentId] });
    },
  });
}

export function useBulkTransferStudents() {
  const qc = useQueryClient();
  return useMutation<BulkTransferResult, Error, Parameters<typeof api.bulkTransferStudents>[0]>({
    mutationFn: (args) => api.bulkTransferStudents(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
    },
  });
}

export function useChangeStudentStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.changeStudentStatus>[0]) =>
      api.changeStudentStatus(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
      qc.invalidateQueries({ queryKey: ['people', 'alumni'] });
      qc.invalidateQueries({ queryKey: ['people', 'student-history', vars.studentId] });
    },
  });
}

export function useSetStudentPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { studentId: string; path: string | null }) =>
      api.setStudentPhoto(args.studentId, args.path),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
    },
  });
}