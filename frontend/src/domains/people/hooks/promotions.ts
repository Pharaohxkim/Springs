import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/promotions';
import type { PromotionPlanInput, StreamRosterEntry } from '../types';

export function usePromotionCandidates(fromYearId: string | null) {
  return useQuery({
    queryKey: ['people', 'promotion-candidates', fromYearId],
    queryFn: () => api.getPromotionCandidates(fromYearId!),
    enabled: !!fromYearId,
    staleTime: 30_000,
  });
}

export function usePromotionPlan(fromYearId: string | null, toYearId: string | null) {
  return useQuery({
    queryKey: ['people', 'promotion-plan', fromYearId, toYearId],
    queryFn: () => api.getPromotionPlan(fromYearId!, toYearId!),
    enabled: !!fromYearId && !!toYearId,
    staleTime: 15_000,
  });
}

export function usePlanPromotion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fromYearId: string; toYearId: string; rows: PromotionPlanInput[] }) =>
      api.planPromotion(args.fromYearId, args.toYearId, args.rows),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'promotion-plan', vars.fromYearId, vars.toYearId] });
    },
  });
}

export function useClearPromotionPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fromYearId: string; toYearId: string }) =>
      api.clearPromotionPlan(args.fromYearId, args.toYearId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'promotion-plan', vars.fromYearId, vars.toYearId] });
    },
  });
}

export function useExecutePromotion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fromYearId: string; toYearId: string }) =>
      api.executePromotion(args.fromYearId, args.toYearId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'promotion-plan', vars.fromYearId, vars.toYearId] });
      qc.invalidateQueries({ queryKey: ['people', 'students'] });
      qc.invalidateQueries({ queryKey: ['people', 'alumni'] });
      qc.invalidateQueries({ queryKey: ['people', 'stream-roster'] });
    },
  });
}

export function useStreamRoster(streamId: string | null) {
  return useQuery<StreamRosterEntry[]>({
    queryKey: ['people', 'stream-roster', streamId],
    queryFn: () => api.listStreamRoster(streamId!),
    enabled: !!streamId,
    staleTime: 60_000,
  });
}