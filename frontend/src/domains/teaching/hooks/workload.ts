import { useQuery } from '@tanstack/react-query';
import * as api from '../api/workload';
import type { TeacherWorkloadItem } from '../types';

export function useTeacherWorkload() {
  return useQuery<TeacherWorkloadItem[]>({
    queryKey: ['teaching', 'workload', 'all'],
    queryFn: () => api.listTeacherWorkload(),
    staleTime: 30_000,
  });
}

export function useProfileIsTeaching(profileId: string | null | undefined) {
  return useQuery<boolean>({
    queryKey: ['teaching', 'profile-is-teaching', profileId],
    queryFn: () => api.profileIsTeaching(profileId!),
    enabled: !!profileId,
    staleTime: 60_000,
  });
}