export type ExamType = 'opener' | 'midterm' | 'end_of_term' | 'end_of_year';

export type ExamStatus =
  | 'draft'
  | 'scheduled'
  | 'entry_open'
  | 'entry_closed'
  | 'review_in_progress'
  | 'published'
  | 'cancelled';

export type ExamSubjectStatus =
  | 'pending'
  | 'in_progress'
  | 'submitted'
  | 'returned'
  | 'reviewed'
  | 'published';

export interface GradeScaleBand {
  id: string;
  label: string;
  min_percentage: number;
  max_percentage: number;
  points: number;
  sort_order: number;
}

export interface GradeScale {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  bands_count: number;
  created_at: string;
}

export interface GradeScaleDetail {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  bands: GradeScaleBand[];
}

export interface AssessmentSettings {
  default_grade_scale_id: string | null;
  auto_seed_exams_on_term_create: boolean;
  default_max_marks_per_subject: number;
  entry_open_lead_days: number;
  entry_close_lead_days: number;
  review_open_lead_days: number;
  publish_requires_all_reviews: boolean;
}

export interface ExamListItem {
  id: string;
  name: string;
  exam_type: ExamType;
  sequence: number;
  status: ExamStatus;
  entry_open_at: string | null;
  entry_close_at: string | null;
  review_open_at: string | null;
  review_close_at: string | null;
  is_active: boolean;
  created_at: string;
  term_id: string;
  term_name: string;
  term_sequence: number;
  year_id: string;
  year_name: string;
  current_version_id: string | null;
  versions_count: number;
  streams_count: number;
  markers_assigned_count: number;
}

export interface ExamListPage {
  total: number;
  limit: number;
  offset: number;
  items: ExamListItem[];
}

export interface ExamDetail {
  id: string;
  name: string;
  exam_type: ExamType;
  sequence: number;
  status: ExamStatus;
  entry_open_at: string | null;
  entry_close_at: string | null;
  review_open_at: string | null;
  review_close_at: string | null;
  is_active: boolean;
  deactivated_at: string | null;
  deactivation_reason: string | null;
  created_at: string;
  updated_at: string;
  term: { id: string; name: string; sequence: number };
  year: { id: string; name: string };
  current_version: {
    id: string;
    version_number: number;
    published_at: string;
  } | null;
  versions_count: number;
  streams_count: number;
  markers_assigned_count: number;
}

export interface CurrentExam {
  id: string;
  name: string;
  exam_type: ExamType;
  status: ExamStatus;
  entry_open_at: string | null;
  entry_close_at: string | null;
}

// Append:

export interface ExamStreamRow {
  id: string;
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  marker_profile_id: string | null;
  marker_name: string | null;
  marker_assigned_at: string | null;
  is_dual_assigned: boolean;
  reviewer_profile_id: string | null;
  reviewer_name: string | null;
  total_subjects: number;
  submitted_count: number;
  reviewed_count: number;
}

export interface EligibleMarker {
  profile_id: string;
  staff_record_id: string;
  full_name: string;
  position: string;
  department: string | null;
  classes_in_this_exam: number;
  is_dual_eligible: boolean;
  role_labels: string[];
}

export interface EligibleReviewer {
  profile_id: string;
  full_name: string;
  position: string;
  role_labels: string[];
}

export interface ReadinessCheck {
  code: string;
  label: string;
  description: string | null;
  severity: 'blocking' | 'warning';
  ok: boolean;
  message: string;
  details: Record<string, unknown> | null;
}

export interface ReadinessResult {
  exam_id: string;
  phase: 'close' | 'open';
  all_blocking_pass: boolean;
  checks: ReadinessCheck[];
}

export interface StateTransitionResult {
  exam_id: string;
  from_status: ExamStatus;
  to_status: ExamStatus;
  seed: {
    streams_added: number;
    subjects_added: number;
    status_rows_added: number;
  } | null;
}

// Append to existing types.ts:

export interface EntryDashboardItem {
  exam_id: string;
  stream_id: string;
  subject_id: string;
  stream_name: string;
  grade_name: string;
  grade_sequence: number;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  status: ExamSubjectStatus;
  submitted_at: string | null;
  reviewed_at: string | null;
  return_reason: string | null;
  marker_profile_id: string | null;
  marker_name: string | null;
  exam_status: ExamStatus;
  can_edit: boolean;
  can_submit: boolean;
}

export interface EntryStudentMark {
  student_id: string;
  admission_number: string;
  full_name: string;
  photo_url: string | null;
  student_status: string;
  mark_id: string | null;
  raw_marks: number | null;
  sections: Array<{ label: string; marks: number | null }>;
  total_marks: number | null;
  percentage: number | null;
  grade: string | null;
  points: number | null;
  subject_comment: string | null;
  is_absent: boolean;
  has_mark: boolean;
  updated_at: string | null;
}

export interface EntryStats {
  total: number;
  entered: number;
  absent: number;
  missing: number;
  mean: number | null;
  high: number | null;
  low: number | null;
}

export interface EntrySectionConfig {
  label: string;
  max_marks: number;
}

export interface EntryData {
  exam: {
    id: string;
    name: string;
    status: ExamStatus;
    entry_open_at: string | null;
    entry_close_at: string | null;
  };
  stream: {
    id: string;
    name: string;
    grade_id: string;
    grade_name: string;
  };
  subject: {
    id: string;
    name: string;
    code: string;
    color: string;
    max_marks: number;
    total_max_marks: number;
    has_sections: boolean;
    sections: EntrySectionConfig[];
  };
  entry_status: ExamSubjectStatus;
  return_reason: string | null;
  returned_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  last_marked_at: string | null;
  can_edit: boolean;
  can_submit: boolean;
  grade_scale_id: string | null;
  roster: EntryStudentMark[];
  stats: EntryStats;
}

export interface SaveMarksResponse {
  saved: number;
  rejected: Array<{ student_id: string; error: string }>;
  updated_marks: Array<{
    student_id: string;
    mark_id: string;
    raw_marks: number | null;
    sections: Array<{ label: string; marks: number | null }>;
    total_marks: number | null;
    percentage: number | null;
    grade: string | null;
    points: number | null;
    is_absent: boolean;
  }>;
}

export interface SaveMarksPayloadRow {
  student_id: string;
  raw_marks: number | null;
  sections: Array<{ label: string; marks: number | null }>;
  is_absent: boolean;
  subject_comment: string | null;
}

export interface SubmitResponse {
  submitted: boolean;
  submitted_at: string;
}

// Append:

export interface ReviewQueueCell {
  exam_id: string;
  stream_id: string;
  stream_name: string;
  grade_id: string;
  grade_name: string;
  grade_sequence: number;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  subject_color: string;
  status: ExamSubjectStatus;
  submitted_at: string | null;
  submitted_by_name: string | null;
  reviewed_at: string | null;
  reviewed_by_name: string | null;
  returned_at: string | null;
  return_reason: string | null;
  reviewer_profile_id: string | null;
  total_students: number;
  entered_count: number;
  class_mean: number | null;
}

export interface ReviewRosterEntry {
  student_id: string;
  admission_number: string;
  full_name: string;
  photo_url: string | null;
  total_marks: number | null;
  percentage: number | null;
  grade: string | null;
  points: number | null;
  subject_comment: string | null;
  is_absent: boolean;
  has_mark: boolean;
  rank: number | null;
  deviation: number | null;
}

export interface ReviewDetail {
  exam: { id: string; name: string; status: ExamStatus };
  stream: { id: string; name: string; grade_name: string };
  subject: {
    id: string;
    name: string;
    code: string;
    color: string;
    max_marks: number;
    has_sections: boolean;
  };
  status: {
    status: ExamSubjectStatus;
    submitted_at: string | null;
    submitted_by_name: string | null;
    reviewed_at: string | null;
    reviewed_by_name: string | null;
    returned_at: string | null;
    return_reason: string | null;
  };
  roster: ReviewRosterEntry[];
  stats: {
    total: number;
    entered: number;
    absent: number;
    missing: number;
    mean: number | null;
    high: number | null;
    low: number | null;
    distribution: Record<string, number>;
  };
  review_history: Array<{
    action: 'submitted' | 'approved' | 'returned' | 'waived';
    actor_name: string | null;
    reason: string | null;
    created_at: string;
  }>;
}

export interface ExamVersionSummary {
  id: string;
  version_number: number;
  published_at: string;
  published_by_name: string | null;
  notes: string | null;
  snapshot_count: number;
  report_card_count: number;
  is_current: boolean;
}

export interface VersionSnapshot {
  version: {
    id: string;
    version_number: number;
    published_at: string;
    notes: string | null;
  };
  exam_id: string;
  streams: Array<{
    stream_id: string;
    stream_name: string;
    grade_name: string;
    payload: Record<string, unknown>;
  }>;
}

export interface PublishResult {
  version_id: string;
  version_number: number;
  streams_snapshotted: number;
  report_cards_created: number;
}

export interface ReopenResult {
  previous_version_id: string | null;
  marks_freed: number;
}

// Append: Final part, for student exam results and report cards

export interface StudentExamSummary {
  exam_id: string;
  exam_name: string;
  exam_type: ExamType;
  term_name: string;
  year_name: string;
  version_id: string;
  version_number: number;
  published_at: string;
  report_card_instance_id: string;
  verification_code: string;
  pdf_generated: boolean;
  viewed_at: string | null;
  summary: {
    mean_grade: string | null;
    total_marks: number | null;
    total_points: number | null;
    stream_position: number | null;
    stream_size: number | null;
    grade_position: number | null;
    grade_size: number | null;
    avg_pct: number | null;
  } | null;
}

export interface StudentSubjectResult {
  subject_id: string;
  name: string;
  code: string;
  max_marks: number;
  total_marks: number | null;
  percentage: number | null;
  grade: string | null;
  points: number | null;
  rank: number | null;
  deviation: number | null;
  comment: string | null;
  teacher_name: string | null;
  is_absent: boolean;
}

export interface StudentExamResult {
  exam: {
    id: string;
    name: string;
    exam_type: ExamType;
    term_name: string;
    year_name: string;
    published_at: string;
    version_number: number;
  };
  stream: {
    stream_id: string;
    stream_name: string;
    grade_name: string;
  };
  student: {
    student_id: string;
    full_name: string;
    admission_number: string;
    photo_url: string | null;
    total_marks: number | null;
    total_points: number | null;
    avg_pct: number | null;
    mean_grade: string | null;
    stream_position: number | null;
    stream_size: number | null;
    grade_position: number | null;
    grade_size: number | null;
    subjects: StudentSubjectResult[];
    class_teacher_comment: string | null;
    principal_comment: string | null;
  };
  class_stats: Record<string, { mean: number; count: number; high: number; low: number }>;
  grade_distribution: Record<string, number>;
  report_card: {
    id: string;
    verification_code: string;
    verification_url: string;
    pdf_generated: boolean;
    pdf_storage_path: string | null;
    pdf_size_bytes: number | null;
    pdf_generated_at: string | null;
  };
}

export interface MyChild {
  student_id: string;
  full_name: string;
  admission_number: string;
  photo_url: string | null;
  grade_name: string | null;
  stream_name: string | null;
  status: string;
}

export interface VerifiedReportCard {
  valid: boolean;
  message?: string;
  student_name?: string;
  admission_number?: string;
  grade_name?: string;
  stream_name?: string;
  exam_name?: string;
  exam_type?: ExamType;
  term_name?: string;
  year_name?: string;
  published_at?: string;
  version_number?: number;
  summary?: {
    mean_grade: string | null;
    total_marks: number | null;
    stream_position: number | null;
    stream_size: number | null;
  } | null;
}

export interface ReportCardUrlResponse {
  ready: boolean;
  message?: string;
  storage_path?: string;
  bucket?: string;
  size_bytes?: number;
  generated_at?: string;
}