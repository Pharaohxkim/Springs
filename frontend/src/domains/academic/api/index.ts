import { supabase } from '@/lib/supabase';
import type {
  AcademicYearListItem,
  AcademicYearDetail,
  AcademicTermSummary,
  AcademicTermDetail,
  AcademicGrade,
  AcademicStreamListItem,
  AcademicStreamDetail,
  CalendarEvent,
  CalendarEventDetail,
  CalendarEventType,
  CalendarEventVisibility,
  SchoolDayOverride,
  CurrentAcademicContext,
  TermReadinessEvaluation,
  ReadinessPhase,
} from '../types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---------- Years ----------

export async function listYears(): Promise<AcademicYearListItem[]> {
  return unwrap(await supabase.rpc('academic_list_years'));
}

export async function getYear(yearId: string): Promise<AcademicYearDetail> {
  return unwrap(await supabase.rpc('academic_get_year', { p_year_id: yearId }));
}

export interface CreateYearArgs {
  name: string;
  start_date: string;
  end_date: string;
  auto_terms?: boolean;
  notes?: string | null;
}

export async function createYear(args: CreateYearArgs): Promise<string> {
  return unwrap(
    await supabase.rpc('academic_create_year', {
      p_name: args.name,
      p_start_date: args.start_date,
      p_end_date: args.end_date,
      p_auto_terms: args.auto_terms ?? true,
      p_notes: args.notes ?? null,
    }),
  );
}

export async function updateYear(
  yearId: string,
  patch: Partial<Pick<AcademicYearDetail, 'name' | 'start_date' | 'end_date' | 'notes'>>,
): Promise<void> {
  unwrap(await supabase.rpc('academic_update_year', { p_year_id: yearId, p_patch: patch }));
}

export async function setCurrentYear(yearId: string): Promise<void> {
  unwrap(await supabase.rpc('academic_set_current_year', { p_year_id: yearId }));
}

export async function lockYear(yearId: string): Promise<void> {
  unwrap(await supabase.rpc('academic_lock_year', { p_year_id: yearId }));
}

export async function unlockYear(yearId: string): Promise<void> {
  unwrap(await supabase.rpc('academic_unlock_year', { p_year_id: yearId }));
}

// ---------- Terms ----------

export async function listTerms(yearId: string): Promise<AcademicTermSummary[]> {
  return unwrap(await supabase.rpc('academic_list_terms', { p_year_id: yearId }));
}

export async function getTerm(termId: string): Promise<AcademicTermDetail> {
  return unwrap(await supabase.rpc('academic_get_term', { p_term_id: termId }));
}

export interface CreateTermArgs {
  year_id: string;
  name: string;
  sequence: number;
  start_date: string;
  end_date: string;
}

export async function createTerm(args: CreateTermArgs): Promise<string> {
  return unwrap(
    await supabase.rpc('academic_create_term', {
      p_year_id: args.year_id,
      p_name: args.name,
      p_sequence: args.sequence,
      p_start_date: args.start_date,
      p_end_date: args.end_date,
    }),
  );
}

export async function updateTerm(
  termId: string,
  patch: Partial<Pick<AcademicTermSummary, 'name' | 'sequence' | 'start_date' | 'end_date'>>,
): Promise<void> {
  unwrap(await supabase.rpc('academic_update_term', { p_term_id: termId, p_patch: patch }));
}

export async function setCurrentTerm(termId: string): Promise<void> {
  unwrap(await supabase.rpc('academic_set_current_term', { p_term_id: termId }));
}

export async function closeTerm(termId: string, reason: string | null): Promise<void> {
  unwrap(await supabase.rpc('academic_close_term', { p_term_id: termId, p_reason: reason }));
}

export async function reopenTerm(termId: string, reason: string): Promise<void> {
  unwrap(await supabase.rpc('academic_reopen_term', { p_term_id: termId, p_reason: reason }));
}

export async function getCurrentAcademicContext(): Promise<CurrentAcademicContext> {
  return unwrap(await supabase.rpc('academic_get_current'));
}

// ---------- Grades ----------

export async function listGrades(): Promise<AcademicGrade[]> {
  return unwrap(await supabase.rpc('academic_list_grades'));
}

export async function toggleGradeActive(gradeId: string, isActive: boolean): Promise<void> {
  unwrap(
    await supabase.rpc('academic_toggle_grade_active', {
      p_grade_id: gradeId,
      p_is_active: isActive,
    }),
  );
}

// ---------- Streams ----------

export interface ListStreamsArgs {
  year_id?: string | null;
  grade_id?: string | null;
  active?: boolean | null;
}

export async function listStreams(args: ListStreamsArgs): Promise<AcademicStreamListItem[]> {
  return unwrap(
    await supabase.rpc('academic_list_streams', {
      p_year_id: args.year_id ?? null,
      p_grade_id: args.grade_id ?? null,
      p_active: args.active === undefined ? true : args.active,
    }),
  );
}

export async function getStream(streamId: string): Promise<AcademicStreamDetail> {
  return unwrap(await supabase.rpc('academic_get_stream', { p_stream_id: streamId }));
}

export interface CreateStreamArgs {
  year_id: string;
  grade_id: string;
  name: string;
  capacity?: number | null;
  class_teacher_id?: string | null;
}

export async function createStream(args: CreateStreamArgs): Promise<string> {
  return unwrap(
    await supabase.rpc('academic_create_stream', {
      p_year_id: args.year_id,
      p_grade_id: args.grade_id,
      p_name: args.name,
      p_capacity: args.capacity ?? null,
      p_class_teacher_id: args.class_teacher_id ?? null,
    }),
  );
}

export interface UpdateStreamPatch {
  name?: string;
  capacity?: number | null;
  class_teacher_id?: string | null;
}

export async function updateStream(streamId: string, patch: UpdateStreamPatch): Promise<void> {
  unwrap(await supabase.rpc('academic_update_stream', { p_stream_id: streamId, p_patch: patch }));
}

export async function setStreamActive(streamId: string, isActive: boolean): Promise<void> {
  unwrap(
    await supabase.rpc('academic_set_stream_active', {
      p_stream_id: streamId,
      p_is_active: isActive,
    }),
  );
}

export async function suggestStreamName(yearId: string, gradeId: string): Promise<string> {
  return unwrap(
    await supabase.rpc('academic_suggest_stream_name', {
      p_year_id: yearId,
      p_grade_id: gradeId,
    }),
  );
}

export async function cloneStreams(fromYearId: string, toYearId: string): Promise<number> {
  return unwrap(
    await supabase.rpc('academic_clone_streams', {
      p_from_year_id: fromYearId,
      p_to_year_id: toYearId,
    }),
  );
}

// ---------- Calendar ----------

export async function listEventTypes(): Promise<CalendarEventType[]> {
  return unwrap(await supabase.rpc('academic_list_event_types'));
}

export async function createEventType(code: string, label: string): Promise<string> {
  return unwrap(
    await supabase.rpc('academic_create_event_type', { p_code: code, p_label: label }),
  );
}

export async function setEventTypeActive(typeId: string, isActive: boolean): Promise<void> {
  unwrap(
    await supabase.rpc('academic_set_event_type_active', {
      p_type_id: typeId,
      p_is_active: isActive,
    }),
  );
}

export interface ListCalendarArgs {
  year_id: string;
  from_date?: string | null;
  to_date?: string | null;
  grade_id?: string | null;
  stream_id?: string | null;
  event_type_code?: string | null;
}

export async function listCalendar(args: ListCalendarArgs): Promise<CalendarEvent[]> {
  return unwrap(
    await supabase.rpc('academic_list_calendar', {
      p_year_id: args.year_id,
      p_from_date: args.from_date ?? null,
      p_to_date: args.to_date ?? null,
      p_grade_id: args.grade_id ?? null,
      p_stream_id: args.stream_id ?? null,
      p_event_type_code: args.event_type_code ?? null,
    }),
  );
}

export async function getCalendarEvent(eventId: string): Promise<CalendarEventDetail> {
  return unwrap(await supabase.rpc('academic_get_calendar_event', { p_event_id: eventId }));
}

export interface CreateCalendarEventArgs {
  year_id: string;
  event_type_id: string;
  title: string;
  start_date: string;
  end_date: string;
  all_day?: boolean;
  start_time?: string | null;
  end_time?: string | null;
  grade_id?: string | null;
  stream_id?: string | null;
  visibility?: CalendarEventVisibility;
  description?: string | null;
}

export async function createCalendarEvent(args: CreateCalendarEventArgs): Promise<string> {
  return unwrap(
    await supabase.rpc('academic_create_calendar_event', {
      p_year_id: args.year_id,
      p_event_type_id: args.event_type_id,
      p_title: args.title,
      p_start_date: args.start_date,
      p_end_date: args.end_date,
      p_all_day: args.all_day ?? true,
      p_start_time: args.start_time ?? null,
      p_end_time: args.end_time ?? null,
      p_grade_id: args.grade_id ?? null,
      p_stream_id: args.stream_id ?? null,
      p_visibility: args.visibility ?? 'all',
      p_description: args.description ?? null,
    }),
  );
}

export async function updateCalendarEvent(
  eventId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  unwrap(
    await supabase.rpc('academic_update_calendar_event', {
      p_event_id: eventId,
      p_patch: patch,
    }),
  );
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  unwrap(await supabase.rpc('academic_delete_calendar_event', { p_event_id: eventId }));
}

// ---------- School days ----------

export async function setSchoolDayOverride(
  date: string,
  isSchoolDay: boolean,
  reason: string,
): Promise<void> {
  unwrap(
    await supabase.rpc('academic_set_school_day_override', {
      p_date: date,
      p_is_school_day: isSchoolDay,
      p_reason: reason,
    }),
  );
}

export async function clearSchoolDayOverride(date: string): Promise<void> {
  unwrap(await supabase.rpc('academic_clear_school_day_override', { p_date: date }));
}

export async function listSchoolDayOverrides(
  fromDate: string,
  toDate: string,
): Promise<SchoolDayOverride[]> {
  return unwrap(
    await supabase.rpc('academic_list_school_day_overrides', {
      p_from_date: fromDate,
      p_to_date: toDate,
    }),
  );
}

export async function countSchoolDays(fromDate: string, toDate: string): Promise<number> {
  return unwrap(
    await supabase.rpc('academic_count_school_days', {
      p_from_date: fromDate,
      p_to_date: toDate,
    }),
  );
}

// ---------- Readiness ----------

export async function evaluateTermChecks(
  termId: string,
  phase: ReadinessPhase,
): Promise<TermReadinessEvaluation> {
  return unwrap(
    await supabase.rpc('academic_evaluate_term_checks', {
      p_term_id: termId,
      p_phase: phase,
    }),
  );
}