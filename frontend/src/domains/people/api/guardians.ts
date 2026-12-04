import { supabase } from '@/lib/supabase';
import type {
  CreateAndLinkGuardianArgs,
  CreateGuardianPayload,
  GuardianAccountCandidate,
  GuardianDetail,
  GuardianLink,
  GuardianListPage,
  GuardianRelationship,
  GuardianSearchResult,
  StudentScheduleContext,
  SiblingInfo,
  UpdateGuardianPatch,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface ListGuardiansArgs {
  search?: string;
  has_students?: boolean | null;
  limit?: number;
  offset?: number;
}

export async function listGuardians(args: ListGuardiansArgs): Promise<GuardianListPage> {
  return unwrap(
    await supabase.rpc('people_list_guardians', {
      p_search: args.search ?? null,
      p_has_students: args.has_students ?? null,
      p_limit: args.limit ?? 50,
      p_offset: args.offset ?? 0,
    }),
  ) as GuardianListPage;
}

export async function searchGuardians(query: string): Promise<GuardianSearchResult[]> {
  return unwrap(
    await supabase.rpc('people_search_guardians', { p_query: query, p_limit: 10 }),
  ) as GuardianSearchResult[];
}

export async function getGuardian(guardianId: string): Promise<GuardianDetail> {
  return unwrap(
    await supabase.rpc('people_get_guardian', { p_guardian_id: guardianId }),
  ) as GuardianDetail;
}

export async function listMyGuardianScheduleContexts(): Promise<StudentScheduleContext[]> {
  return unwrap<StudentScheduleContext[]>(
    await supabase.rpc('people_list_my_guardian_schedule_contexts'),
  );
}

export async function listGuardianAccountCandidates(
  guardianId: string,
): Promise<GuardianAccountCandidate[]> {
  return unwrap(
    await supabase.rpc('people_list_guardian_account_candidates', {
      p_guardian_id: guardianId,
    }),
  ) as GuardianAccountCandidate[];
}

export async function setGuardianAccount(args: {
  guardianId: string;
  profileId: string | null;
}): Promise<void> {
  unwrap(
    await supabase.rpc('people_set_guardian_account', {
      p_guardian_id: args.guardianId,
      p_profile_id: args.profileId,
    }),
  );
}

export async function createGuardian(payload: CreateGuardianPayload): Promise<string> {
  return unwrap(
    await supabase.rpc('people_create_guardian', { p_payload: payload }),
  ) as string;
}

export async function updateGuardian(
  guardianId: string,
  patch: UpdateGuardianPatch,
): Promise<void> {
  unwrap(
    await supabase.rpc('people_update_guardian', {
      p_guardian_id: guardianId,
      p_patch: patch,
    }),
  );
}

export async function linkGuardian(args: {
  studentId: string;
  guardianId: string;
  relationship: GuardianRelationship;
  isPrimary: boolean;
  isEmergency: boolean;
  canPickup: boolean;
  hasCustody: boolean;
  notes?: string | null;
}): Promise<string> {
  return unwrap(
    await supabase.rpc('people_link_guardian', {
      p_student_id: args.studentId,
      p_guardian_id: args.guardianId,
      p_relationship: args.relationship,
      p_is_primary: args.isPrimary,
      p_is_emergency: args.isEmergency,
      p_can_pickup: args.canPickup,
      p_has_custody: args.hasCustody,
      p_notes: args.notes ?? null,
    }),
  ) as string;
}

export async function unlinkGuardian(studentId: string, guardianId: string): Promise<void> {
  unwrap(
    await supabase.rpc('people_unlink_guardian', {
      p_student_id: studentId,
      p_guardian_id: guardianId,
    }),
  );
}

export async function setGuardianLinkFlags(args: {
  studentId: string;
  guardianId: string;
  isPrimary?: boolean | null;
  isEmergency?: boolean | null;
  canPickup?: boolean | null;
  hasCustody?: boolean | null;
}): Promise<void> {
  unwrap(
    await supabase.rpc('people_set_guardian_link_flags', {
      p_student_id: args.studentId,
      p_guardian_id: args.guardianId,
      p_is_primary: args.isPrimary ?? null,
      p_is_emergency: args.isEmergency ?? null,
      p_can_pickup: args.canPickup ?? null,
      p_has_custody: args.hasCustody ?? null,
    }),
  );
}

export async function createAndLinkGuardian(args: CreateAndLinkGuardianArgs): Promise<string> {
  return unwrap(
    await supabase.rpc('people_create_and_link_guardian', {
      p_student_id: args.student_id,
      p_guardian_payload: args.guardian,
      p_relationship: args.relationship,
      p_is_primary: args.is_primary,
      p_is_emergency: args.is_emergency,
      p_can_pickup: args.can_pickup,
      p_has_custody: args.has_custody,
    }),
  ) as string;
}

export async function listStudentGuardians(studentId: string): Promise<GuardianLink[]> {
  return unwrap(
    await supabase.rpc('people_list_student_guardians', { p_student_id: studentId }),
  ) as GuardianLink[];
}

export async function listStudentSiblings(studentId: string): Promise<SiblingInfo[]> {
  return unwrap(
    await supabase.rpc('people_list_student_siblings', { p_student_id: studentId }),
  ) as SiblingInfo[];
}