import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/substitutes';
import type {
  CreateSubstitutePayload,
  SubstituteCandidate,
  SubstituteItem,
} from '../types';

export function useSubstituteCandidates(allocationId: string | null) {
  return useQuery<SubstituteCandidate[]>({
    queryKey: ['teaching', 'substitute-candidates', allocationId],
    queryFn: () => api.listSubstituteCandidates(allocationId!),
    enabled: !!allocationId,
    staleTime: 30_000,
  });
}

export function useSubstitutes(args: api.ListSubstitutesArgs) {
  return useQuery<SubstituteItem[]>({
    queryKey: ['teaching', 'substitutes', args],
    queryFn: () => api.listSubstitutes(args),
    staleTime: 30_000,
  });
}

export function useSubstitute(id: string | null) {
  return useQuery<SubstituteItem | null>({
    queryKey: ['teaching', 'substitute', id],
    queryFn: () => api.getSubstitute(id!),
    enabled: !!id,
    staleTime: 20_000,
  });
}

export function useCreateSubstitute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSubstitutePayload) => api.createSubstitute(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'substitutes'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'allocation'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'workload'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'teacher-allocations'] });
    },
  });
}

export function useDeleteSubstitute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteSubstitute(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teaching', 'substitutes'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'allocation'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'allocations'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'workload'] });
      qc.invalidateQueries({ queryKey: ['teaching', 'teacher-allocations'] });
    },
  });
}