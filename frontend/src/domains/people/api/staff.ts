import { supabase } from '@/lib/supabase';
import type {
  CreateStaffPayload,
  StaffDetail,
  StaffListPage,
  UnrecordedStaffUser,
  UpdateStaffPatch,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export interface ListStaffArgs {
  search?: string;
  department?: string | null;
  active?: boolean | null;
  limit?: number;
  offset?: number;
}

export async function listStaff(args: ListStaffArgs): Promise<StaffListPage> {
  return unwrap(
    await supabase.rpc('people_list_staff', {
      p_search: args.search ?? null,
      p_department: args.department ?? null,
      p_active: args.active === undefined ? true : args.active,
      p_limit: args.limit ?? 50,
      p_offset: args.offset ?? 0,
    }),
  ) as StaffListPage;
}

export async function listStaffDepartments(): Promise<string[]> {
  return unwrap(await supabase.rpc('people_list_staff_departments')) as string[];
}

export async function getStaff(staffId: string): Promise<StaffDetail> {
  return unwrap(
    await supabase.rpc('people_get_staff', { p_staff_id: staffId }),
  ) as StaffDetail;
}

export async function getMyStaffRecord(): Promise<StaffDetail | null> {
  return unwrap(await supabase.rpc('people_get_my_staff_record')) as StaffDetail | null;
}

export async function listUnrecordedStaffUsers(search: string): Promise<UnrecordedStaffUser[]> {
  return unwrap(
    await supabase.rpc('people_list_unrecorded_staff_users', {
      p_search: search || null,
      p_limit: 20,
    }),
  ) as UnrecordedStaffUser[];
}

export async function nextEmployeeNumber(): Promise<string> {
  return unwrap(await supabase.rpc('people_next_employee_number')) as string;
}

export async function createStaff(payload: CreateStaffPayload): Promise<string> {
  return unwrap(
    await supabase.rpc('people_create_staff', { p_payload: payload }),
  ) as string;
}

export async function updateStaff(staffId: string, patch: UpdateStaffPatch): Promise<void> {
  unwrap(
    await supabase.rpc('people_update_staff', {
      p_staff_id: staffId,
      p_patch: patch,
    }),
  );
}

export async function deactivateStaff(staffId: string, reason: string): Promise<void> {
  unwrap(
    await supabase.rpc('people_deactivate_staff', {
      p_staff_id: staffId,
      p_reason: reason,
    }),
  );
}

export async function reactivateStaff(staffId: string): Promise<void> {
  unwrap(
    await supabase.rpc('people_reactivate_staff', {
      p_staff_id: staffId,
    }),
  );
}