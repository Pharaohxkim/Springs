// academics types
export interface AcademicYearListItem {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  locked_at: string | null;
  notes: string | null;
  term_count: number;
  stream_count: number;
}

export interface AcademicTermSummary {
  id: string;
  name: string;
  sequence: number;
  start_date: string;
  end_date: string;
  is_current: boolean;
  closed_at: string | null;
  reopened_at: string | null;
}

export interface AcademicYearDetail {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  locked_at: string | null;
  locked_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  terms: AcademicTermSummary[];
}

export type TermEditingWindow = 'full' | 'end_date_only' | 'read_only';

export interface AcademicTermDetail {
  id: string;
  year_id: string;
  year_name: string;
  year_locked_at: string | null;
  name: string;
  sequence: number;
  start_date: string;
  end_date: string;
  is_current: boolean;
  closed_at: string | null;
  closed_by: string | null;
  reopened_at: string | null;
  reopened_by: string | null;
  editing_window: TermEditingWindow;
}

export interface AcademicGrade {
  id: string;
  name: string;
  sequence: number;
  is_active: boolean;
  stream_count: number;
}

export interface AcademicStreamListItem {
  id: string;
  year_id: string;
  year_name: string;
  grade_id: string;
  grade_name: string;
  name: string;
  capacity: number | null;
  class_teacher_id: string | null;
  class_teacher_name: string | null;
  is_active: boolean;
}

export interface AcademicStreamDetail extends AcademicStreamListItem {
  created_at: string;
}

export interface CalendarEventType {
  id: string;
  code: string;
  label: string;
  is_system: boolean;
  is_active: boolean;
}

export type CalendarEventVisibility = 'all' | 'staff' | 'admin';

export interface CalendarEvent {
  id: string;
  year_id: string;
  event_type_id: string;
  event_type_code: string;
  event_type_label: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  all_day: boolean;
  start_time: string | null;
  end_time: string | null;
  grade_id: string | null;
  stream_id: string | null;
  visibility: CalendarEventVisibility;
}

export interface CalendarEventDetail extends CalendarEvent {
  created_by: string | null;
  created_at: string;
}

export interface SchoolDayOverride {
  id: string;
  date: string;
  is_school_day: boolean;
  reason: string | null;
  created_at: string;
}

export interface CurrentAcademicContext {
  year: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
  } | null;
  term: {
    id: string;
    name: string;
    sequence: number;
    start_date: string;
    end_date: string;
    is_current: boolean;
    closed_at: string | null;
  } | null;
}

export type ReadinessCheckSeverity = 'blocking' | 'warning';

export interface ReadinessCheckResult {
  code: string;
  label: string;
  description: string | null;
  severity: ReadinessCheckSeverity;
  ok: boolean;
  message: string;
  details: Record<string, unknown> | null;
}

export type ReadinessPhase = 'close' | 'open';

export interface TermReadinessEvaluation {
  term_id: string;
  phase: ReadinessPhase;
  all_blocking_pass: boolean;
  checks: ReadinessCheckResult[];
}