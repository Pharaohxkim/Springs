export type StudentStatus =
  | 'active'
  | 'suspended'
  | 'graduated'
  | 'transferred'
  | 'withdrawn'
  | 'expelled';

export type StudentGender = 'female' | 'male' | 'other' | 'unspecified';

export interface StudentListItem {
  id: string;
  admission_number: string;
  full_name: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  age: number;
  gender: StudentGender;
  photo_url: string | null;
  status: StudentStatus;
  enrolled_on: string;
  exited_on: string | null;
  exit_reason: string | null;
  medical_alert: boolean;
  current_stream_id: string | null;
  stream_name: string | null;
  grade_name: string | null;
  created_at: string;
}

export interface StudentAddress {
  line: string | null;
  city: string | null;
  county: string | null;
  postal_code: string | null;
}

export interface StudentCurrentStream {
  id: string;
  name: string;
  grade_id: string;
  grade_name: string;
  year_id: string;
  year_name: string;
}

export interface StudentDetail {
  id: string;
  admission_number: string;
  first_name: string;
  last_name: string;
  other_names: string | null;
  full_name: string;
  date_of_birth: string;
  age: number;
  gender: StudentGender;
  nationality: string | null;
  religion: string | null;
  photo_url: string | null;
  phone: string | null;
  email: string | null;
  address: StudentAddress;
  status: StudentStatus;
  enrolled_on: string;
  exited_on: string | null;
  exit_reason: string | null;
  medical_alert: boolean;
  medical_notes: string | null;
  medical_notes_visible: boolean;
  previous_school: string | null;
  transfer_certificate_url: string | null;
  current_stream: StudentCurrentStream | null;
  created_at: string;
  updated_at: string;
}

export interface StudentListPage {
  total: number;
  limit: number;
  offset: number;
  items: StudentListItem[];
}

export interface AlumniListItem {
  id: string;
  admission_number: string;
  full_name: string;
  photo_url: string | null;
  status: StudentStatus;
  enrolled_on: string;
  exited_on: string;
  exit_reason: string | null;
  last_stream_name: string | null;
  last_grade_name: string | null;
}

export interface AlumniPage {
  total: number;
  limit: number;
  offset: number;
  items: AlumniListItem[];
}

export interface StreamHistoryEntry {
  kind: 'stream';
  occurred_at: string;
  occurred_on: string;
  stream_id: string;
  stream_name: string | null;
  grade_name: string | null;
  reason: string | null;
  ended_on: string | null;
}

export interface AuditHistoryEntry {
  kind: 'audit';
  occurred_at: string;
  event_type: string;
  target_ref: string;
  payload: Record<string, unknown> | null;
}

export type HistoryEntry = StreamHistoryEntry | AuditHistoryEntry;

export interface BulkTransferResult {
  succeeded: Array<{ id: string; name: string }>;
  failed: Array<{ id: string; name: string; error: string }>;
}

export interface CreateStudentPayload {
  first_name: string;
  last_name: string;
  other_names?: string;
  date_of_birth: string;
  gender: StudentGender;
  nationality?: string;
  religion?: string;
  phone?: string;
  email?: string;
  address_line?: string;
  address_city?: string;
  address_county?: string;
  postal_code?: string;
  status?: StudentStatus;
  enrolled_on?: string;
  stream_id?: string;
  medical_notes?: string;
  medical_alert?: boolean;
  previous_school?: string;
}

export type UpdateStudentPatch = Partial<
  Omit<CreateStudentPayload, 'date_of_birth' | 'first_name' | 'last_name'>
> & {
  first_name?: string;
  last_name?: string;
  date_of_birth?: string;
  photo_url?: string;
};