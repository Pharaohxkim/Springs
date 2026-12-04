import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/guardians';
import type {
  CreateAndLinkGuardianArgs,
  CreateGuardianPayload,
  GuardianDetail,
  GuardianLink,
  GuardianListPage,
  GuardianRelationship,
  StudentScheduleContext,
  UpdateGuardianPatch,
} from '../types';

const GUARDIAN_PAGE_SIZE = 50;

export interface GuardianFilters {
  search: string;
  has_students: boolean | null;
}

export function useGuardiansInfinite(filters: GuardianFilters) {
  return useInfiniteQuery<GuardianListPage>({
    queryKey: ['people', 'guardians', filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.listGuardians({
        ...filters,
        limit: GUARDIAN_PAGE_SIZE,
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

export function useGuardian(guardianId: string | undefined) {
  return useQuery<GuardianDetail>({
    queryKey: ['people', 'guardian', guardianId],
    queryFn: () => api.getGuardian(guardianId!),
    enabled: !!guardianId,
    staleTime: 30_000,
  });
}

export function useMyGuardianScheduleContexts() {
  return useQuery<StudentScheduleContext[]>({
    queryKey: ['people', 'my-guardian-schedule-contexts'],
    queryFn: () => api.listMyGuardianScheduleContexts(),
    staleTime: 60_000,
  });
}

export function useGuardianAccountCandidates(guardianId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['people', 'guardian-account-candidates', guardianId],
    queryFn: () => {
      if (!guardianId) throw new Error('Guardian ID is required.');
      return api.listGuardianAccountCandidates(guardianId);
    },
    enabled: !!guardianId && enabled,
    staleTime: 15_000,
  });
}

export function useGuardianSearch(query: string, enabled: boolean) {
  return useQuery({
    queryKey: ['people', 'guardian-search', query],
    queryFn: () => api.searchGuardians(query),
    enabled: enabled && query.trim().length >= 2,
    staleTime: 15_000,
  });
}

export function useStudentGuardians(studentId: string | undefined) {
  return useQuery<GuardianLink[]>({
    queryKey: ['people', 'student-guardians', studentId],
    queryFn: () => api.listStudentGuardians(studentId!),
    enabled: !!studentId,
    staleTime: 15_000,
  });
}

export function useStudentSiblings(studentId: string | undefined) {
  return useQuery({
    queryKey: ['people', 'student-siblings', studentId],
    queryFn: () => api.listStudentSiblings(studentId!),
    enabled: !!studentId,
    staleTime: 30_000,
  });
}

export function useCreateGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateGuardianPayload) => api.createGuardian(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people', 'guardians'] });
    },
  });
}

export function useUpdateGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { guardianId: string; patch: UpdateGuardianPatch }) =>
      api.updateGuardian(args.guardianId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'guardian', vars.guardianId] });
      void qc.invalidateQueries({
        queryKey: ['people', 'guardian-account-candidates', vars.guardianId],
      });
      qc.invalidateQueries({ queryKey: ['people', 'guardians'] });
    },
  });
}

export function useSetGuardianAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { guardianId: string; profileId: string | null }) =>
      api.setGuardianAccount(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'guardian', vars.guardianId] });
      void qc.invalidateQueries({
        queryKey: ['people', 'guardian-account-candidates', vars.guardianId],
      });
      qc.invalidateQueries({ queryKey: ['people', 'guardians'] });
    },
  });
}

export function useLinkGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.linkGuardian>[0]) => api.linkGuardian(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student-guardians', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'guardian', vars.guardianId] });
      qc.invalidateQueries({ queryKey: ['people', 'guardians'] });
      qc.invalidateQueries({ queryKey: ['people', 'student-siblings', vars.studentId] });
    },
  });
}

export function useUnlinkGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { studentId: string; guardianId: string }) =>
      api.unlinkGuardian(args.studentId, args.guardianId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student-guardians', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'guardian', vars.guardianId] });
      qc.invalidateQueries({ queryKey: ['people', 'student-siblings', vars.studentId] });
    },
  });
}

export function useSetGuardianLinkFlags() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.setGuardianLinkFlags>[0]) =>
      api.setGuardianLinkFlags(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student-guardians', vars.studentId] });
      qc.invalidateQueries({ queryKey: ['people', 'guardian', vars.guardianId] });
    },
  });
}

export function useCreateAndLinkGuardian() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: CreateAndLinkGuardianArgs) => api.createAndLinkGuardian(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'student-guardians', vars.student_id] });
      qc.invalidateQueries({ queryKey: ['people', 'student-siblings', vars.student_id] });
      qc.invalidateQueries({ queryKey: ['people', 'guardians'] });
    },
  });
}

export type { GuardianRelationship };