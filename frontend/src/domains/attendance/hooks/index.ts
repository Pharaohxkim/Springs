import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import * as api from '../api';
import type {
  AttendanceRegisterDetail,
  AttendanceRegisterListPage,
  MyTodayResponse,
  SaveMarksRow,
  StreamSummaryRow,
  StudentAttendanceSummary,
} from '../types';
import type { ChildAttendanceSummary, DailyTrailEntry } from '../types';
import type {
  SnapshotDetail,
  SnapshotReadiness,
  SnapshotVersion,
  SnapshotVersionDetail,
} from '../types';

export function useRegisters(args: api.ListRegistersArgs) {
  return useOfflineQuery<AttendanceRegisterListPage>({
    queryKey: ['attendance', 'registers', args],
    queryFn: () => api.listRegisters(args),
    cache: {
      domain: 'attendance',
      entity: 'registers',
      id: JSON.stringify(args),
      ttl_s: 300,
    },
    staleTime: 30_000,
  });
}

export function useRegister(streamId: string | undefined, date: string | undefined) {
  return useQuery<AttendanceRegisterDetail>({
    queryKey: ['attendance', 'register', streamId, date],
    queryFn: () => api.getRegister(streamId!, date!),
    enabled: !!streamId && !!date,
    staleTime: 15_000,
  });
}

export function useMyToday() {
  return useOfflineQuery<MyTodayResponse>({
    queryKey: ['attendance', 'my-today'],
    queryFn: () => api.getMyToday(),
    cache: { domain: 'attendance', entity: 'my_today', id: 'today', ttl_s: 120 },
    staleTime: 30_000,
  });
}

export function useOpenRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { streamId: string; date: string }) =>
      api.openRegister(args.streamId, args.date),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['attendance', 'register', vars.streamId, vars.date] });
      qc.invalidateQueries({ queryKey: ['attendance', 'registers'] });
      qc.invalidateQueries({ queryKey: ['attendance', 'my-today'] });
    },
  });
}

export function useSaveMarksBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { registerId: string; sessionId: string; marks: SaveMarksRow[] }) =>
      api.saveMarksBatch(args.registerId, args.sessionId, args.marks),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', 'register'] });
    },
  });
}

export function useSubmitRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (registerId: string) => api.submitRegister(registerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
}

export function useReopenRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { registerId: string; reason: string }) =>
      api.reopenRegister(args.registerId, args.reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] });
    },
  });
}

export function useStudentSummary(studentId: string | undefined, termId: string | undefined) {
  return useQuery<StudentAttendanceSummary>({
    queryKey: ['attendance', 'student-summary', studentId, termId],
    queryFn: () => api.getStudentSummary(studentId!, termId!),
    enabled: !!studentId && !!termId,
    staleTime: 60_000,
  });
}

export function useStreamSummary(streamId: string | undefined, termId: string | undefined) {
  return useQuery<StreamSummaryRow[]>({
    queryKey: ['attendance', 'stream-summary', streamId, termId],
    queryFn: () => api.getStreamSummary(streamId!, termId!),
    enabled: !!streamId && !!termId,
    staleTime: 60_000,
  });
}

export function useCurrentTermId() {
  return useQuery<string | null>({
    queryKey: ['attendance', 'current-term-id'],
    queryFn: () => api.getCurrentTermId(),
    staleTime: 5 * 60_000,
  });
}

export function useStudentDailyTrail(
  studentId: string | undefined,
  fromDate: string | undefined,
  toDate: string | undefined,
) {
  return useQuery<DailyTrailEntry[]>({
    queryKey: ['attendance', 'daily-trail', studentId, fromDate, toDate],
    queryFn: () => api.getStudentDailyTrail(studentId!, fromDate!, toDate!),
    enabled: !!studentId && !!fromDate && !!toDate,
    staleTime: 60_000,
  });
}

export function useMyChildrenAttendance(termId: string | undefined) {
  return useQuery<ChildAttendanceSummary[]>({
    queryKey: ['attendance', 'my-children-attendance', termId],
    queryFn: () => api.getMyChildrenAttendance(termId!),
    enabled: !!termId,
    staleTime: 60_000,
  });
}

export function useSnapshotReadiness(termId: string | undefined) {
  return useQuery<SnapshotReadiness>({
    queryKey: ['attendance', 'snapshot-readiness', termId],
    queryFn: () => api.getSnapshotReadiness(termId!),
    enabled: !!termId,
    staleTime: 15_000,
  });
}

export function useSnapshots(termId: string | undefined) {
  return useQuery<SnapshotVersion[]>({
    queryKey: ['attendance', 'snapshots', termId],
    queryFn: () => api.listSnapshots(termId!),
    enabled: !!termId,
    staleTime: 30_000,
  });
}

export function useSnapshotVersion(
  termId: string | undefined,
  versionNumber: number | null,
) {
  return useQuery<SnapshotVersionDetail>({
    queryKey: ['attendance', 'snapshot-version', termId, versionNumber],
    queryFn: () => api.getSnapshotVersion(termId!, versionNumber!),
    enabled: !!termId && versionNumber != null,
    staleTime: 60_000,
  });
}

export function useSnapshot(studentId: string | undefined, termId: string | undefined) {
  return useQuery<SnapshotDetail | null>({
    queryKey: ['attendance', 'snapshot', studentId, termId],
    queryFn: () => api.getSnapshot(studentId!, termId!),
    enabled: !!studentId && !!termId,
    staleTime: 60_000,
  });
}

export function usePublishSnapshot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (termId: string) => api.publishTermSnapshot(termId),
    onSuccess: (_, termId) => {
      qc.invalidateQueries({ queryKey: ['attendance', 'snapshots', termId] });
      qc.invalidateQueries({ queryKey: ['attendance', 'snapshot-readiness', termId] });
      qc.invalidateQueries({ queryKey: ['attendance', 'snapshot-version', termId] });
    },
  });
}