import { supabase } from '@/lib/supabase';
import type {
  CreateSubstitutePayload,
  SubstituteCandidate,
  SubstituteItem,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function listSubstituteCandidates(allocationId: string): Promise<SubstituteCandidate[]> {
  return unwrap(
    await supabase.rpc('teaching_list_substitute_candidates', { p_allocation_id: allocationId }),
  ) as SubstituteCandidate[];
}

export async function createSubstitute(payload: CreateSubstitutePayload): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_create_substitute', {
      p_allocation_id: payload.allocation_id,
      p_substitute_profile_id: payload.substitute_profile_id,
      p_from_date: payload.from_date,
      p_to_date: payload.to_date,
      p_skip_periods: payload.skip_periods ?? [],
      p_reason: payload.reason ?? null,
    }),
  ) as string;
}

export interface ListSubstitutesArgs {
  active_only?: boolean;
  from_date?: string | null;
  to_date?: string | null;
}

export async function listSubstitutes(args: ListSubstitutesArgs): Promise<SubstituteItem[]> {
  return unwrap(
    await supabase.rpc('teaching_list_substitutes', {
      p_active_only: args.active_only ?? false,
      p_from_date: args.from_date ?? null,
      p_to_date: args.to_date ?? null,
    }),
  ) as SubstituteItem[];
}

export async function getSubstitute(id: string): Promise<SubstituteItem | null> {
  return unwrap(
    await supabase.rpc('teaching_get_substitute', { p_id: id }),
  ) as SubstituteItem | null;
}

export async function deleteSubstitute(id: string): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_delete_substitute', { p_id: id }),
  );
}