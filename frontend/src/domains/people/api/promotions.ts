import { supabase } from '@/lib/supabase';
import type {
  PromotionCandidate,
  PromotionExecuteResult,
  PromotionPlanInput,
  PromotionPlanRow,
  StreamRosterEntry,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function getPromotionCandidates(fromYearId: string): Promise<PromotionCandidate[]> {
  return unwrap(
    await supabase.rpc('academic_get_promotion_candidates', { p_from_year_id: fromYearId }),
  ) as PromotionCandidate[];
}

export async function planPromotion(
  fromYearId: string,
  toYearId: string,
  rows: PromotionPlanInput[],
): Promise<{ planned: number }> {
  return unwrap(
    await supabase.rpc('academic_plan_promotion', {
      p_from_year_id: fromYearId,
      p_to_year_id: toYearId,
      p_rows: rows,
    }),
  ) as { planned: number };
}

export async function getPromotionPlan(
  fromYearId: string,
  toYearId: string,
): Promise<PromotionPlanRow[]> {
  return unwrap(
    await supabase.rpc('academic_get_promotion_plan', {
      p_from_year_id: fromYearId,
      p_to_year_id: toYearId,
    }),
  ) as PromotionPlanRow[];
}

export async function clearPromotionPlan(
  fromYearId: string,
  toYearId: string,
): Promise<number> {
  return unwrap(
    await supabase.rpc('academic_clear_promotion_plan', {
      p_from_year_id: fromYearId,
      p_to_year_id: toYearId,
    }),
  ) as number;
}

export async function executePromotion(
  fromYearId: string,
  toYearId: string,
): Promise<PromotionExecuteResult> {
  return unwrap(
    await supabase.rpc('academic_execute_promotion', {
      p_from_year_id: fromYearId,
      p_to_year_id: toYearId,
    }),
  ) as PromotionExecuteResult;
}

export async function listStreamRoster(streamId: string): Promise<StreamRosterEntry[]> {
  return unwrap(
    await supabase.rpc('people_list_stream_roster', { p_stream_id: streamId }),
  ) as StreamRosterEntry[];
}