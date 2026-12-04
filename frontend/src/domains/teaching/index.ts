// Public API of Domain 3 — the only surface downstream domains may import.
// Part 3.1 surface only; 3.2 and 3.3 extend.

export type {
  SubjectListItem,
  SubjectDetail,
  SubjectGradeAssignment,
  GradeMatrixSubject,
  GradeMatrixGrade,
  GradeMatrixAssignment,
  GradeSubjectMatrix,
  CurriculumSubject,
  CreateSubjectPayload,
  UpdateSubjectPatch,
} from './types';

export {
  useSubjects,
  useSubject,
  useGradeSubjectMatrix,
  useCurriculumForStream,
} from './hooks';

// Append:

export type {
  TeacherWorkloadItem,
  SubstituteCandidate,
  SubstituteItem,
  CreateSubstitutePayload,
} from './types';

export {
  useTeacherWorkload,
  useSubstitutes,
  useCreateSubstitute,
  useDeleteSubstitute,
  useSubstituteCandidates,
  useProfileIsTeaching,
} from './hooks';

// Append:

export type {
  TimetableTemplateListItem,
  TimetableTemplateDetail,
  TimetablePeriod,
  TimetableRoom,
  TimetableSlotItem,
  TimetableStreamInfo,
  TimetableDraftView,
  TimetableOverviewStream,
  TimetableOverviewResult,
  TimetableConflict,
  TimetableConflictResult,
  GenerateDraftResult,
  PublishResult,
} from './types';

export {
  useTimetableTemplates,
  useTimetableRooms,
  useTimetableOverview,
  useStreamTimetableDraft,
  useTimetableConflicts,
} from './hooks';

// Append:

export type {
  TimetableSlotSubstitute,
  PublishedTimetableSlot,
  PublishedTimetable,
  TeacherTimetableSlot,
  TeacherTimetable,
  TimetableVersionSummary,
} from './types';

export {
  useStreamTimetable,
  useTeacherTimetable,
  useMyTimetable,
  useStreamTimetableHistory,
  useVersionSlots,
} from './hooks';