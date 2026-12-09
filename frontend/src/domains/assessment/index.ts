// main index file for assessment and exams domain.
// shall contain all the exports from this domain, so that other domains can import from this domain using a single import statement
// e.g. import { useAssessment } from '@/domains/assessment';
// this file should not contain any logic, only the exports from this domain.

// Public API of Domain 4 — the surface downstream domains may import.
// Part 4.1 surface only; later parts extend.

export type {
  ExamType,
  ExamStatus,
  ExamSubjectStatus,
  GradeScale,
  GradeScaleBand,
  GradeScaleDetail,
  AssessmentSettings,
  ExamListItem,
  ExamListPage,
  ExamDetail,
  CurrentExam,
} from './types';

export {
  EXAM_TYPE_LABELS,
  EXAM_STATUS_LABELS,
  EXAM_STATUS_TONES,
} from './constants';

export {
  useCurrentExam,
  useExams,
  useExam,
  useGradeScales,
  useGradeScale,
} from './hooks';

// Append:

export type {
  ExamStreamRow,
  EligibleMarker,
  EligibleReviewer,
  ReadinessCheck,
  ReadinessResult,
  StateTransitionResult,
} from './types';

export {
  useExamStreams,
  useExamReadiness,
  useTransitionExam,
  useEligibleMarkers,
  useEligibleReviewers,
} from './hooks';

// Append:

export type {
  EntryDashboardItem,
  EntryStudentMark,
  EntryStats,
  EntrySectionConfig,
  EntryData,
  SaveMarksResponse,
  SaveMarksPayloadRow,
  SubmitResponse,
} from './types';

export {
  useEntryDashboard,
  useEntryData,
  useSaveMarksBatch,
  useSubmitSubject,
  useOnlineStatus,
} from './hooks';
export type { SaveMarksInput } from './hooks';

// Append: final part, for assessment review and publishing

export type {
  ReviewQueueCell,
  ReviewRosterEntry,
  ReviewDetail,
  ExamVersionSummary,
  VersionSnapshot,
  PublishResult,
  ReopenResult,
} from './types';

export {
  useReviewQueue,
  useReviewDetail,
  useVersions,
  usePublishExam,
  useReopenExam,
  useApproveSubject,
  useReturnSubject,
  useWaiveSubject,
} from './hooks';

// Append: Final part, for student results and report cards

export type {
  StudentExamSummary,
  StudentSubjectResult,
  StudentExamResult,
  MyChild,
  VerifiedReportCard,
  ReportCardUrlResponse,
} from './types';

export {
  useMyStudentId,
  useMyChildren,
  useStudentExams,
  useStudentExamResults,
  useVerifyReportCard,
} from './hooks';