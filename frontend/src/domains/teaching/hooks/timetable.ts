import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/timetable';
import type {
  GenerateDraftResult,
  PublishResult,
  TimetableConflictResult,
  TimetableDraftView,
  TimetableOverviewResult,
  TimetableRoom,
  TimetableTemplateDetail,
  TimetableTemplateListItem,
} from '../types';

// Templates

export function useTimetableTemplates() {
  return useQuery<TimetableTemplateListItem[]>({
    queryKey: ['teaching', 'timetable-templates'],
    queryFn: () => api.listTemplates(),
    staleTime: 60_000,
  });
}

export function useTimetableTemplate(id: string | null) {
  return useQuery<TimetableTemplateDetail>({
    queryKey: ['teaching', 'timetable-template', id],
    queryFn: () => api.getTemplate(id!),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCreateTimetableTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { name: string; description: string | null }) =>
      api.createTemplate(args.name, args.description),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching', 'timetable-templates'] }),
  });
}

export function useUpdateTimetableTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { templateId: string; patch: { name?: string; description?: string | null } }) =>
      api.updateTemplate(args.templateId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-template', vars.templateId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-templates'] });
    },
  });
}

export function useSetDefaultTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) => api.setDefaultTemplate(templateId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching', 'timetable-templates'] }),
  });
}

export function useSetPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      templateId: string;
      day: number;
      index: number;
      patch: { name?: string; start_time: string; end_time: string; is_break?: boolean };
    }) => api.setPeriod(args.templateId, args.day, args.index, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-template', vars.templateId] });
    },
  });
}

export function useDeletePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { templateId: string; day: number; index: number }) =>
      api.deletePeriod(args.templateId, args.day, args.index),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-template', vars.templateId] });
    },
  });
}

// Rooms

export function useTimetableRooms() {
  return useQuery<TimetableRoom[]>({
    queryKey: ['teaching', 'timetable-rooms'],
    queryFn: () => api.listRooms(),
    staleTime: 60_000,
  });
}

export function useCreateRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { name: string; capacity: number | null; roomType: 'classroom' | 'lab' | 'hall' | 'outdoor' | 'other' }) =>
      api.createRoom(args.name, args.capacity, args.roomType),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching', 'timetable-rooms'] }),
  });
}

export function useUpdateRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { roomId: string; patch: { name?: string; capacity?: number | null; room_type?: string } }) =>
      api.updateRoom(args.roomId, args.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching', 'timetable-rooms'] }),
  });
}

export function useSetRoomActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { roomId: string; isActive: boolean }) =>
      api.setRoomActive(args.roomId, args.isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teaching', 'timetable-rooms'] }),
  });
}

// Stream settings

export function useAssignStreamTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { streamId: string; templateId: string; defaultRoomId: string | null }) =>
      api.assignStreamTemplate(args.streamId, args.templateId, args.defaultRoomId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-overview'] });
    },
  });
}

// Overview + draft view

export function useTimetableOverview() {
  return useQuery<TimetableOverviewResult>({
    queryKey: ['teaching', 'timetable-overview'],
    queryFn: () => api.getTimetableOverview(),
    staleTime: 30_000,
  });
}

export function useStreamTimetableDraft(streamId: string | undefined) {
  return useQuery<TimetableDraftView>({
    queryKey: ['teaching', 'timetable-draft', streamId],
    queryFn: () => api.getStreamTimetableDraft(streamId!),
    enabled: !!streamId,
    staleTime: 15_000,
  });
}

// Slots

export function useUpsertSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { streamId: string; day: number; period: number; allocationId: string; roomId: string | null }) =>
      api.upsertSlot(args.streamId, args.day, args.period, args.allocationId, args.roomId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-overview'] });
    },
  });
}

export function useClearSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { streamId: string; day: number; period: number }) =>
      api.clearSlot(args.streamId, args.day, args.period),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', vars.streamId] });
    },
  });
}

export function useClearDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (streamId: string) => api.clearDraft(streamId),
    onSuccess: (_, streamId) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-overview'] });
    },
  });
}

// Conflicts

export function useTimetableConflicts(streamId: string | undefined) {
  return useQuery<TimetableConflictResult>({
    queryKey: ['teaching', 'timetable-conflicts', streamId],
    queryFn: () => api.detectConflicts(streamId!),
    enabled: !!streamId,
    staleTime: 10_000,
  });
}

// Generation + publish

export function useGenerateDraft() {
  const qc = useQueryClient();
  return useMutation<GenerateDraftResult, Error, {
    streamId: string;
    strategy: 'class_teacher_clustered' | 'conflict_free';
    seed: number;
    fillEmptyOnly: boolean;
  }>({
    mutationFn: (args) => api.generateDraft(args.streamId, args.strategy, args.seed, args.fillEmptyOnly),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-conflicts', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-overview'] });
    },
  });
}

export function usePublishTimetable() {
  const qc = useQueryClient();
  return useMutation<PublishResult, Error, { streamId: string; notes: string | null }>({
    mutationFn: (args) => api.publishTimetable(args.streamId, args.notes),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-conflicts', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-overview'] });
    },
  });
}

export function useAmendFromPublished() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (streamId: string) => api.amendFromPublished(streamId),
    onSuccess: (_, streamId) => {
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-draft', streamId] });
      qc.invalidateQueries({ queryKey: ['teaching', 'timetable-conflicts', streamId] });
    },
  });
}