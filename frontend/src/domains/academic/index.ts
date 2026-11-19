// Public API of Domain 1 — the only surface downstream domains may import.

export type {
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
  ReadinessCheckResult,
  ReadinessPhase,
  ReadinessCheckSeverity,
  TermEditingWindow,
} from './types';

export { TERM_SEQUENCE_LABELS, EVENT_VISIBILITY_LABELS, TERM_EDITING_WINDOW_LABELS } from './constants';

export {
  useCurrentAcademicContext,
  useYears,
  useYear,
  useTerms,
  useTerm,
  useGrades,
  useStreams,
  useStream,
  useCalendarEvents,
  useEventTypes,
  useSchoolDayOverrides,
} from './hooks';