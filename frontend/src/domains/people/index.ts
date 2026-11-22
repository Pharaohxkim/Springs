// Public API of Domain 2 — the only surface downstream domains may import.
// Part 2.1 surface only; subsequent parts extend.

export type {
  StudentStatus,
  StudentGender,
  StudentListItem,
  StudentDetail,
  StudentListPage,
  StudentAddress,
  StudentCurrentStream,
  AlumniListItem,
  AlumniPage,
  HistoryEntry,
  BulkTransferResult,
  CreateStudentPayload,
  UpdateStudentPatch,
} from './types';

export {
  STUDENT_STATUSES,
  EXIT_STATUSES,
  STATUS_LABELS,
  STATUS_TONES,
  GENDER_LABELS,
  isExited,
  ageFromDob,
} from './constants';

export {
  useStudent,
  useStudentHistory,
  useStudentsInfinite,
  useAlumniInfinite,
} from './hooks';