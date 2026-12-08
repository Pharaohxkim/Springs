import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/staff';
import type {
  CreateStaffPayload,
  StaffDetail,
  StaffListPage,
  UpdateStaffPatch,
} from '../types';

const STAFF_PAGE_SIZE = 50;

export interface StaffFilters {
  search: string;
  department: string | null;
  active: boolean | null;
}

export function useStaffInfinite(filters: StaffFilters) {
  return useInfiniteQuery<StaffListPage>({
    queryKey: ['people', 'staff', filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.listStaff({
        ...filters,
        limit: STAFF_PAGE_SIZE,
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

export function useStaff(staffId: string | undefined) {
  return useQuery<StaffDetail>({
    queryKey: ['people', 'staff-item', staffId],
    queryFn: () => api.getStaff(staffId!),
    enabled: !!staffId,
    staleTime: 30_000,
  });
}

export function useMyStaffRecord() {
  return useQuery<StaffDetail | null>({
    queryKey: ['people', 'my-staff-record'],
    queryFn: () => api.getMyStaffRecord(),
    staleTime: 30_000,
  });
}

export function useStaffDepartments() {
  return useQuery<string[]>({
    queryKey: ['people', 'staff-departments'],
    queryFn: () => api.listStaffDepartments(),
    staleTime: 5 * 60_000,
  });
}

export function useUnrecordedStaffUsers(search: string, enabled: boolean) {
  return useQuery({
    queryKey: ['people', 'unrecorded-staff', search],
    queryFn: () => api.listUnrecordedStaffUsers(search),
    enabled,
    staleTime: 15_000,
  });
}

export function useNextEmployeeNumber(enabled: boolean) {
  return useQuery({
    queryKey: ['people', 'next-employee-number'],
    queryFn: () => api.nextEmployeeNumber(),
    enabled,
    staleTime: 30_000,
  });
}

export function useCreateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStaffPayload) => api.createStaff(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['people', 'staff'] });
      qc.invalidateQueries({ queryKey: ['people', 'unrecorded-staff'] });
      qc.invalidateQueries({ queryKey: ['people', 'next-employee-number'] });
    },
  });
}

export function useUpdateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { staffId: string; patch: UpdateStaffPatch }) =>
      api.updateStaff(args.staffId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'staff-item', vars.staffId] });
      qc.invalidateQueries({ queryKey: ['people', 'staff'] });
    },
  });
}

export function useDeactivateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { staffId: string; reason: string }) =>
      api.deactivateStaff(args.staffId, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['people', 'staff-item', vars.staffId] });
      qc.invalidateQueries({ queryKey: ['people', 'staff'] });
      // Roles revoked → invalidate Identity cache too
      qc.invalidateQueries({ queryKey: ['identity', 'users'] });
    },
  });
}

export function useReactivateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (staffId: string) => api.reactivateStaff(staffId),
    onSuccess: (_, staffId) => {
      qc.invalidateQueries({ queryKey: ['people', 'staff-item', staffId] });
      qc.invalidateQueries({ queryKey: ['people', 'staff'] });
    },
  });
}