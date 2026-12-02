import { supabase } from '@/lib/supabase';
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

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// Templates

export async function listTemplates(): Promise<TimetableTemplateListItem[]> {
  return unwrap(
    await supabase.rpc('teaching_list_timetable_templates'),
  ) as TimetableTemplateListItem[];
}

export async function getTemplate(id: string): Promise<TimetableTemplateDetail> {
  return unwrap(
    await supabase.rpc('teaching_get_timetable_template', { p_id: id }),
  ) as TimetableTemplateDetail;
}

export async function createTemplate(name: string, description: string | null): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_create_timetable_template', {
      p_name: name,
      p_description: description,
    }),
  ) as string;
}

export async function updateTemplate(
  templateId: string,
  patch: { name?: string; description?: string | null },
): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_update_timetable_template', {
      p_template_id: templateId,
      p_patch: patch,
    }),
  );
}

export async function setDefaultTemplate(templateId: string): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_set_default_template', { p_template_id: templateId }),
  );
}

export async function setPeriod(
  templateId: string,
  day: number,
  index: number,
  patch: {
    name?: string;
    start_time: string;
    end_time: string;
    is_break?: boolean;
  },
): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_set_period', {
      p_template_id: templateId,
      p_day: day,
      p_index: index,
      p_patch: patch,
    }),
  ) as string;
}

export async function deletePeriod(
  templateId: string,
  day: number,
  index: number,
): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_delete_period', {
      p_template_id: templateId,
      p_day: day,
      p_index: index,
    }),
  );
}

// Rooms

export async function listRooms(): Promise<TimetableRoom[]> {
  return unwrap(
    await supabase.rpc('teaching_list_timetable_rooms'),
  ) as TimetableRoom[];
}

export async function createRoom(
  name: string,
  capacity: number | null,
  roomType: 'classroom' | 'lab' | 'hall' | 'outdoor' | 'other',
): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_create_timetable_room', {
      p_name: name,
      p_capacity: capacity,
      p_room_type: roomType,
    }),
  ) as string;
}

export async function updateRoom(
  roomId: string,
  patch: { name?: string; capacity?: number | null; room_type?: string },
): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_update_timetable_room', {
      p_room_id: roomId,
      p_patch: patch,
    }),
  );
}

export async function setRoomActive(roomId: string, isActive: boolean): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_set_room_active', {
      p_room_id: roomId,
      p_is_active: isActive,
    }),
  );
}

// Stream settings

export async function assignStreamTemplate(
  streamId: string,
  templateId: string,
  defaultRoomId: string | null,
): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_assign_stream_template', {
      p_stream_id: streamId,
      p_template_id: templateId,
      p_default_room_id: defaultRoomId,
    }),
  );
}

// Overview and view

export async function getTimetableOverview(): Promise<TimetableOverviewResult> {
  return unwrap(
    await supabase.rpc('teaching_timetable_overview'),
  ) as TimetableOverviewResult;
}

export async function getStreamTimetableDraft(streamId: string): Promise<TimetableDraftView> {
  return unwrap(
    await supabase.rpc('teaching_get_stream_timetable_draft', { p_stream_id: streamId }),
  ) as TimetableDraftView;
}

// Slots

export async function upsertSlot(
  streamId: string,
  day: number,
  period: number,
  allocationId: string,
  roomId: string | null,
): Promise<string> {
  return unwrap(
    await supabase.rpc('teaching_upsert_slot', {
      p_stream_id: streamId,
      p_day: day,
      p_period: period,
      p_allocation_id: allocationId,
      p_room_id: roomId,
    }),
  ) as string;
}

export async function clearSlot(streamId: string, day: number, period: number): Promise<void> {
  unwrap(
    await supabase.rpc('teaching_clear_slot', {
      p_stream_id: streamId,
      p_day: day,
      p_period: period,
    }),
  );
}

export async function clearDraft(streamId: string): Promise<number> {
  return unwrap(
    await supabase.rpc('teaching_clear_draft', { p_stream_id: streamId }),
  ) as number;
}

// Conflicts

export async function detectConflicts(streamId: string): Promise<TimetableConflictResult> {
  return unwrap(
    await supabase.rpc('teaching_detect_timetable_conflicts', { p_stream_id: streamId }),
  ) as TimetableConflictResult;
}

// Generation and publish

export async function generateDraft(
  streamId: string,
  strategy: 'class_teacher_clustered' | 'conflict_free',
  seed: number,
  fillEmptyOnly: boolean,
): Promise<GenerateDraftResult> {
  return unwrap(
    await supabase.rpc('teaching_generate_draft', {
      p_stream_id: streamId,
      p_strategy: strategy,
      p_seed: seed,
      p_fill_empty_only: fillEmptyOnly,
    }),
  ) as GenerateDraftResult;
}

export async function publishTimetable(
  streamId: string,
  notes: string | null,
): Promise<PublishResult> {
  return unwrap(
    await supabase.rpc('teaching_publish_timetable', {
      p_stream_id: streamId,
      p_notes: notes,
    }),
  ) as PublishResult;
}

export async function amendFromPublished(streamId: string): Promise<number> {
  return unwrap(
    await supabase.rpc('teaching_amend_from_published', { p_stream_id: streamId }),
  ) as number;
}