export type AttendanceStatus = 'present' | 'absent' | 'late';
export type RegisterStatus = 'in_progress' | 'submitted' | 'reopened';

export interface AttendanceRegisterListItem {
  id: string;
  stream_id: string;
  register_date: string;
  status: RegisterStatus;
  term_id: string;
  marked_count: number;
  roster_count: number;
  opened_at: string;
  submitted_at: string | null;
  stream_name: string;
  class_teacher_id: string | null;
  class_teacher_name: string | null;
  grade_name: string;
  grade_sequence: number;
  year_name: string;
}

export interface AttendanceRegisterListPage {
  total: number;
  limit: number;
  offset: number;
  items: AttendanceRegisterListItem[];
}

export interface AttendanceRosterEntry {
  student_id: string;
  admission_number: string;
  full_name: string;
  photo_url: string | null;
  mark_status: AttendanceStatus | null;
  mark_reason: string | null;
  marked_at: string | null;
}

export interface AttendanceRegisterStats {
  total: number;
  present: number;
  absent: number;
  late: number;
  marked: number;
  unmarked: number;
}

export interface AttendanceRegisterDetail {
  stream: {
    id: string;
    name: string;
    grade_id: string;
    grade_name: string;
    year_id: string;
    year_name: string;
    class_teacher_id: string | null;
    class_teacher_name: string | null;
  };
  date: string;
  is_school_day: boolean;
  is_exam_period: boolean;
  term: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    day_number: number;
    day_count: number;
  } | null;
  register: {
    id: string;
    status: RegisterStatus;
    opened_at: string;
    submitted_at: string | null;
    reopened_at: string | null;
    reopen_reason: string | null;
    marked_count: number;
  } | null;
  roster: AttendanceRosterEntry[];
  stats: AttendanceRegisterStats;
  can_open: boolean;
  can_edit: boolean;
  can_submit: boolean;
  can_reopen: boolean;
}

export interface MyTodayStreamStatus {
  stream_id: string;
  stream_name: string;
  grade_name: string;
  register_id: string | null;
  register_status: RegisterStatus | null;
  is_school_day: boolean;
  roster_count: number;
  marked_count: number;
}

export interface MyTodayResponse {
  date: string;
  is_school_day: boolean;
  streams: MyTodayStreamStatus[];
}

export interface SaveMarksRow {
  student_id: string;
  status: AttendanceStatus;
  reason?: string | null;
}

export interface SaveMarksResponse {
  saved: number;
  rejected: Array<{ student_id: string; error: string }>;
  marked_count: number;
}

export interface SubmitResponse {
  submitted: boolean;
  submitted_at: string;
  absentees_count: number;
}

export interface ReopenResponse {
  reopened: boolean;
  reopened_at: string;
}

export interface StudentAttendanceSummary {
  student: {
    id: string;
    full_name: string;
    admission_number: string;
    stream_id: string | null;
  };
  term_id: string;
  present_days: number;
  absent_days: number;
  late_days: number;
  total_days: number;
  percentage: number | null;
  monthly: Array<{
    month: string;
    present: number;
    absent: number;
    late: number;
    total: number;
  }>;
}

export interface StreamSummaryRow {
  student_id: string;
  full_name: string;
  admission_number: string;
  present_days: number;
  absent_days: number;
  late_days: number;
  total_days: number;
  percentage: number | null;
}

// Append to existing types.ts:

export interface DailyTrailEntry {
  date: string;
  status: AttendanceStatus;
  reason: string | null;
}

export interface ChildAttendanceSummary {
  student_id: string;
  full_name: string;
  admission_number: string;
  photo_url: string | null;
  stream_name: string | null;
  grade_name: string | null;
  summary: StudentAttendanceSummary | null;
}

export interface SnapshotReadiness {
  term_id: string;
  total_registers: number;
  submitted_registers: number;
  in_progress_registers: number;
  reopened_registers: number;
  all_submitted: boolean;
  has_registers: boolean;
  current_version: number;
  current_version_student_count: number;
  current_version_published_at: string | null;
  next_version_number: number;
}

export interface SnapshotVersion {
  version_number: number;
  published_at: string;
  published_by_name: string | null;
  student_count: number;
  average_percentage: number | null;
}

export interface SnapshotStudentRow {
  student_id: string;
  full_name: string;
  admission_number: string;
  stream_name: string | null;
  grade_name: string | null;
  present_days: number;
  absent_days: number;
  late_days: number;
  total_school_days: number;
  percentage: number | null;
}

export interface SnapshotVersionDetail {
  term_id: string;
  version_number: number;
  published_at: string;
  published_by_name: string | null;
  students: SnapshotStudentRow[];
}

export interface SnapshotDetail {
  term_id: string;
  student_id: string;
  version_number: number;
  present_days: number;
  absent_days: number;
  late_days: number;
  total_school_days: number;
  percentage: number | null;
  published_at: string;
  payload: Record<string, unknown>;
}

export interface PublishSnapshotResponse {
  term_id: string;
  version_number: number;
  student_count: number;
  skipped: number;
}