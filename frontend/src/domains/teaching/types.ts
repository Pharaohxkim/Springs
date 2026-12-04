export interface SubjectListItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  is_academic: boolean;
  is_active: boolean;
  grades_count: number;
  created_at: string;
}

export interface SubjectGradeAssignment {
  id: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  periods_per_week_suggested: number;
  is_optional: boolean;
}

export interface SubjectDetail {
  id: string;
  code: string;
  name: string;
  description: string | null;
  color: string;
  is_academic: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  grade_assignments: SubjectGradeAssignment[];
}

export interface GradeMatrixSubject {
  id: string;
  code: string;
  name: string;
  color: string;
  is_academic: boolean;
}

export interface GradeMatrixGrade {
  id: string;
  name: string;
  sequence: number;
}

export interface GradeMatrixAssignment {
  subject_id: string;
  grade_id: string;
  periods_per_week_suggested: number;
  is_optional: boolean;
}

export interface GradeSubjectMatrix {
  grades: GradeMatrixGrade[];
  subjects: GradeMatrixSubject[];
  assignments: GradeMatrixAssignment[];
}

export interface CurriculumSubject {
  subject_id: string;
  code: string;
  name: string;
  color: string;
  is_academic: boolean;
  periods_per_week_suggested: number;
  is_optional: boolean;
}

export interface CreateSubjectPayload {
  code: string;
  name: string;
  description?: string | null;
  color?: string | null;
  is_academic?: boolean;
}

export interface UpdateSubjectPatch {
  name?: string;
  description?: string | null;
  color?: string;
  is_academic?: boolean;
}

// Append to the existing types.ts:

export interface EligibleTeacher {
  profile_id: string;
  staff_record_id: string;
  full_name: string;
  position: string;
  department: string | null;
  periods_loaded: number;
  allocations_count: number;
  role_labels: string[];
}

export interface AllocationRow {
  id: string;
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  year_id: string;
  year_name: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  subject_color: string;
  is_academic: boolean;
  teacher_profile_id: string;
  teacher_name: string;
  teacher_position: string;
  periods_per_week: number;
  is_active: boolean;
  created_at: string;
  has_active_substitute: boolean;
}

export interface StreamMeta {
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  year_id: string;
  curriculum_subject_count: number;
}

export interface AllocationListResult {
  items: AllocationRow[];
  streams_meta: StreamMeta[];
  total: number;
}

export interface StreamAllocationSubject {
  subject_id: string;
  code: string;
  name: string;
  color: string;
  is_academic: boolean;
  suggested_periods: number;
  is_optional: boolean;
  allocation_id: string | null;
  teacher_profile_id: string | null;
  teacher_name: string | null;
  teacher_position: string | null;
  periods_per_week: number | null;
  is_active: boolean;
}

export interface StreamAllocationSummary {
  stream: {
    id: string;
    name: string;
    grade_id: string;
    grade_name: string;
    grade_sequence: number;
    year_id: string;
    year_name: string;
    year_locked_at: string | null;
    is_active: boolean;
  };
  subjects: StreamAllocationSubject[];
  summary: {
    total_subjects: number;
    assigned_count: number;
    total_periods_suggested: number;
    total_periods_assigned: number;
  };
}

export interface TeacherAllocationRow {
  id: string;
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  year_id: string;
  year_name: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  subject_color: string;
  is_academic: boolean;
  periods_per_week: number;
  is_active: boolean;
  has_active_substitute: boolean;
}

export interface TeacherAllocationView {
  teacher: {
    profile_id: string;
    full_name: string;
    position: string;
    department: string | null;
    employee_number: string;
    is_active: boolean;
  };
  allocations: TeacherAllocationRow[];
  summary: {
    total_periods: number;
    allocation_count: number;
    stream_count: number;
    subject_count: number;
  };
}

export interface AllocationDetail {
  id: string;
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  year_id: string;
  year_name: string;
  year_locked_at: string | null;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  subject_color: string;
  is_academic: boolean;
  teacher_profile_id: string;
  teacher_name: string;
  teacher_position: string;
  periods_per_week: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  teacher_total_periods: number;
  substitutes: Array<{
    id: string;
    substitute_profile_id: string;
    substitute_name: string;
    from_date: string;
    to_date: string;
    skip_periods: number[];
    reason: string | null;
  }>;
}

export interface BulkAllocateRow {
  subject_id: string;
  teacher_profile_id: string;
  periods_per_week: number;
}

export interface BulkAllocateResult {
  created: number;
  updated: number;
  failed: Array<{ subject_id: string; error: string }>;
}

export interface CloneAllocationsResult {
  cloned: number;
  skipped: Array<{
    reason: string;
    subject_name: string;
    stream_name: string;
  }>;
}

// Append:

export interface TeacherWorkloadItem {
  profile_id: string;
  staff_record_id: string;
  full_name: string;
  position: string;
  department: string | null;
  employee_number: string;
  is_active: boolean;
  total_periods: number;
  allocation_count: number;
  stream_count: number;
  subject_count: number;
  class_teacher_of: Array<{
    stream_id: string;
    stream_name: string;
    grade_name: string;
    grade_sequence: number;
  }>;
  active_substitute_assignments: number;
  substitute_covered: number;
}

export interface SubstituteCandidate {
  profile_id: string;
  full_name: string;
  position: string;
  department: string | null;
  total_periods: number;
  allocations_count: number;
}

export interface SubstituteItem {
  id: string;
  allocation_id: string;
  stream_id: string;
  stream_name: string;
  grade_name: string;
  year_name: string;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  primary_teacher_profile_id: string;
  primary_teacher_name: string;
  substitute_profile_id: string;
  substitute_name: string;
  from_date: string;
  to_date: string;
  skip_periods: number[];
  reason: string | null;
  created_at: string;
  is_active: boolean;
  is_upcoming: boolean;
  is_past: boolean;
}

export interface CreateSubstitutePayload {
  allocation_id: string;
  substitute_profile_id: string;
  from_date: string;
  to_date: string;
  skip_periods?: number[];
  reason?: string | null;
}

// Append:

export interface TimetableTemplateListItem {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  days_configured: number;
  total_periods: number;
  lesson_periods: number;
  streams_using: number;
}

export interface TimetablePeriod {
  id: string;
  day_of_week: number;
  index: number;
  name: string;
  start_time: string;
  end_time: string;
  is_break: boolean;
}

export interface TimetableTemplateDetail {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  periods: TimetablePeriod[];
}

export interface TimetableRoom {
  id: string;
  name: string;
  capacity: number | null;
  room_type: 'classroom' | 'lab' | 'hall' | 'outdoor' | 'other';
  is_active: boolean;
}

export interface TimetableSlotItem {
  id: string;
  day_of_week: number;
  period_index: number;
  allocation_id: string;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  teacher_profile_id: string;
  teacher_name: string;
  room_id: string | null;
  room_name: string | null;
}

export interface TimetableStreamInfo {
  id: string;
  name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  year_id: string;
  year_name: string;
  year_locked_at: string | null;
}

export interface TimetableDraftView {
  stream: TimetableStreamInfo;
  template: {
    id: string;
    name: string;
    is_default: boolean;
    periods: Array<{
      day_of_week: number;
      index: number;
      name: string;
      start_time: string;
      end_time: string;
      is_break: boolean;
    }>;
  } | null;
  slots: TimetableSlotItem[];
  published_version: {
    id: string;
    version_number: number;
    published_at: string;
  } | null;
}

export interface TimetableOverviewStream {
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  year_id: string;
  year_name: string;
  has_draft: boolean;
  published_version: { id: string; version_number: number; published_at: string } | null;
  stale_slot_count: number;
}

export interface TimetableOverviewResult {
  streams: TimetableOverviewStream[];
}

export interface TimetableConflict {
  kind: string;
  message: string;
  slot_id?: string;
  day_of_week?: number;
  period_index?: number;
  teacher_name?: string;
  room_name?: string;
  subject_name?: string;
  subject_id?: string;
  allocation_id?: string;
  target?: number;
  scheduled?: number;
}

export interface TimetableConflictResult {
  blocking: TimetableConflict[];
  warnings: TimetableConflict[];
  blocking_count: number;
  warning_count: number;
  has_draft: boolean;
}

export interface GenerateDraftResult {
  slots_created: number;
  unfilled: Array<{
    allocation_id: string;
    subject_name: string;
    target: number;
    scheduled: number;
    missing: number;
  }>;
  strategy: string;
}

export interface PublishResult {
  version_id: string;
  version_number: number;
  slot_count: number;
}

// Append to existing types.ts:

export interface TimetableSlotSubstitute {
  profile_id: string;
  name: string;
}

export interface PublishedTimetableSlot {
  slot_id: string;
  day_of_week: number;
  period_index: number;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  teacher_profile_id: string;
  teacher_name: string;
  room_name: string | null;
  substitute: TimetableSlotSubstitute | null;
}

export interface PublishedTimetable {
  stream: {
    id: string;
    name: string;
    grade_id: string;
    grade_name: string;
    grade_sequence: number;
    year_id: string;
    year_name: string;
  };
  version: {
    id: string;
    version_number: number;
    published_at: string;
    notes: string | null;
  } | null;
  as_of_date: string;
  template: {
    id: string;
    name: string;
    periods: Array<{
      day_of_week: number;
      index: number;
      name: string;
      start_time: string;
      end_time: string;
      is_break: boolean;
    }>;
  } | null;
  slots: PublishedTimetableSlot[];
}

export interface TeacherTimetableSlot {
  day_of_week: number;
  period_index: number;
  period_name: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  stream_id: string;
  stream_name: string;
  grade_name: string;
  room_name: string | null;
  is_substituting: boolean;
  is_substituted: boolean;
  substitute_name: string | null;
  original_teacher_name: string | null;
}

export interface TeacherTimetable {
  teacher: {
    profile_id: string;
    full_name: string;
    position: string;
    employee_number: string;
  };
  week_start: string;
  week_end: string;
  periods: Array<{
    day_of_week: number;
    index: number;
    name: string;
    start_time: string;
    end_time: string;
    is_break: boolean;
  }>;
  slots: TeacherTimetableSlot[];
}

export interface TimetableVersionSummary {
  id: string;
  version_number: number;
  published_at: string;
  published_by: string | null;
  published_by_name: string | null;
  notes: string | null;
  slot_count: number;
}

// TimetableSlotItem gains an optional substitute field for read-only views
export interface TimetableSlotItemWithSubstitute extends TimetableSlotItem {
  substitute?: TimetableSlotSubstitute | null;
}