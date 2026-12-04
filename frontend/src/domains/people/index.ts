// Public API of Domain 2 — the only surface downstream domains may import.
// Part 2.1 surface only; subsequent parts extend.

export type {
  StudentStatus,
  StudentGender,
  StudentListItem,
  StudentDetail,
  StudentAccountCandidate,
  StudentScheduleContext,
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

export type {
  GuardianRelationship,
  GuardianListItem,
  GuardianListPage,
  GuardianDetail,
  GuardianAccountCandidate,
  GuardianLinkedStudent,
  GuardianLink,
  GuardianSearchResult,
  SiblingInfo,
  CreateGuardianPayload,
  UpdateGuardianPatch,
  CreateAndLinkGuardianArgs,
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
  GUARDIAN_RELATIONSHIPS,
  RELATIONSHIP_LABELS,
} from './constants'

export {
  useStudent,
  useMyStudentScheduleContext,
  useStudentAccountCandidates,
  useSetStudentAccount,
  useStudentHistory,
  useStudentsInfinite,
  useStudentOverviewCounts,
  useAlumniInfinite,
} from './hooks';

export {
  useGuardian,
  useMyGuardianScheduleContexts,
  useGuardianAccountCandidates,
  useSetGuardianAccount,
  useStudentGuardians,
  useStudentSiblings,
} from './hooks';

// New for the import pages

export {
  usePreviewImport,
  useCommitImport,
  useImportBatch,
  downloadErrorReport,
} from './hooks/import';
export type {
  ImportPreviewResult,
  ImportPreviewRow,
  ImportBatch,
} from './hooks/import';

// New for the promotion pages

export type {
  PromotionAction,
  PromotionStatus,
  PromotionCandidate,
  PromotionPlanRow,
  PromotionPlanInput,
  PromotionExecuteResult,
  StreamRosterEntry,
} from './types';

export {
  usePromotionCandidates,
  usePromotionPlan,
  useExecutePromotion,
  useStreamRoster,
} from './hooks';

// New for the staff pages

export type {
  EmploymentType,
  StaffListItem,
  StaffListPage,
  StaffDetail,
  StaffRole,
  UnrecordedStaffUser,
  CreateStaffPayload,
  UpdateStaffPatch,
} from './types';

export {
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
} from './constants';

export {
  useStaff,
  useStaffDepartments,
  useMyStaffRecord,
} from './hooks';