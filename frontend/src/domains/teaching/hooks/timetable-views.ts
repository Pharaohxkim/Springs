import { useQuery } from '@tanstack/react-query';
import * as api from '../api/timetable-views';
import type {
  PublishedTimetable,
  TeacherTimetable,
  TimetableVersionSummary,
} from '../types';

export function useStreamTimetable(streamId: string | undefined, asOfDate?: string) {
  return useQuery<PublishedTimetable>({
    queryKey: ['teaching', 'stream-timetable', streamId, asOfDate ?? 'today'],
    queryFn: () => api.getStreamTimetable(streamId!, asOfDate),
    enabled: !!streamId,
    staleTime: 60_000,
  });
}

export function useTeacherTimetable(teacherProfileId: string | undefined, weekStart?: string) {
  return useQuery<TeacherTimetable>({
    queryKey: ['teaching', 'teacher-timetable', teacherProfileId, weekStart ?? 'current'],
    queryFn: () => api.getTeacherTimetable(teacherProfileId!, weekStart),
    enabled: !!teacherProfileId,
    staleTime: 60_000,
  });
}

export function useMyTimetable(weekStart?: string) {
  return useQuery<TeacherTimetable>({
    queryKey: ['teaching', 'my-timetable', weekStart ?? 'current'],
    queryFn: () => api.getMyTimetable(weekStart),
    staleTime: 60_000,
  });
}

export function useStreamTimetableHistory(streamId: string | undefined) {
  return useQuery<TimetableVersionSummary[]>({
    queryKey: ['teaching', 'stream-timetable-history', streamId],
    queryFn: () => api.getStreamTimetableHistory(streamId!),
    enabled: !!streamId,
    staleTime: 60_000,
  });
}

export function useVersionSlots(versionId: string | undefined) {
  return useQuery({
    queryKey: ['teaching', 'version-slots', versionId],
    queryFn: () => api.getVersionSlots(versionId!),
    enabled: !!versionId,
    staleTime: 60_000,
  });
}