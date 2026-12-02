import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import * as api from '../api/allocations';
import type {
  AllocationDetail,
  AllocationListResult,
  BulkAllocateResult,
  CloneAllocationsResult,
  EligibleTeacher,
  StreamAllocationSummary,
  TeacherAllocationView,
} from '../types';

export function useEligibleTeachers() {
  return useOfflineQuery<EligibleTeacher[]>({
    queryKey: ['teaching', 'eligible-teachers'],
    queryFn: () => api.listEligibleTeachers(),
    cache: { domain: 'teaching', entity: 'eligible_teachers', id: 'all', ttl_s: 1800 },
    staleTime: 60_000,
  });
}

export function useAllocations(args: api.ListAllocationsArgs) {
  return useOfflineQuery<AllocationListResult>({
    queryKey: ['teaching', 'allocations', args],
    queryFn: () => api.listAllocations(args),
    cache: {
      domain: 'teaching',
      entity: 'allocations',
      id: JSON.stringify(args),
      ttl_s: 900,
    },
    staleTime: 30_000,
  });
}

export function useStreamAllocationSummary(streamId: string | undefined) {
  return useQuery<StreamAllocationSummary>({
    queryKey: ['teaching', 'stream-summary', streamId],
    queryFn: () => api.getStreamAllocationSummary(streamId!),
    enabled: !!streamId,
    staleTime: 20_000,
  });
}

export function useTeacherAllocations(teacherProfileId: string | undefined) {
  return useQuery<TeacherAllocationView>({
    queryKey: ['teaching', 'teacher-allocations', teacherProfileId],
    queryFn: () => api.getTeacherAllocations(teacherProfileId!),
    enabled: !!teacherProfileId,
    staleTime: 20_000,
  });
}

export function useAllocation(allocationId: string | undefined) {
  return useQuery<AllocationDetail>({
    queryKey: ['teaching', 'allocation', allocationId],
    queryFn: () => api.getAllocation(allocationId!),
    enabled: !!allocationId,
    staleTime: 20_000,
  });
}

export function useCreateAllocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.createAllocation>[0]) => api.createAllocation(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'stream-summary'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'teacher-allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'eligible-teachers'] });
    },
  });
}

export function useUpdateAllocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof api.updateAllocation>[0]) => api.updateAllocation(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'allocation', vars.allocationId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'stream-summary'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'teacher-allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'eligible-teachers'] });
    },
  });
}

export function useSetAllocationActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { allocationId: string; isActive: boolean }) =>
      api.setAllocationActive(args.allocationId, args.isActive),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'stream-summary'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'teacher-allocations'] });
    },
  });
}

export function useBulkAllocate() {
  const qc = useQueryClient();
  return useMutation<BulkAllocateResult, Error, { streamId: string; rows: Parameters<typeof api.bulkAllocate>[1] }>({
    mutationFn: ({ streamId, rows }) => api.bulkAllocate(streamId, rows),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'stream-summary'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'eligible-teachers'] });
    },
  });
}

export function useCloneAllocations() {
  const qc = useQueryClient();
  return useMutation<CloneAllocationsResult, Error, { fromYearId: string; toYearId: string }>({
    mutationFn: ({ fromYearId, toYearId }) => api.cloneAllocations(fromYearId, toYearId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'eligible-teachers'] });
    },
  });
}