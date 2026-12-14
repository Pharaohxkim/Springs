// Public API of Domain 5 — Part 5.1 surface only.

export type {
  AttendanceStatus,
  RegisterStatus,
  AttendanceRegisterListItem,
  AttendanceRegisterListPage,
  AttendanceRosterEntry,
  AttendanceRegisterStats,
  AttendanceRegisterDetail,
  MyTodayStreamStatus,
  MyTodayResponse,
  StudentAttendanceSummary,
  StreamSummaryRow,
} from './types';

export {
  useRegister,
  useRegisters,
  useMyToday,
  useStudentSummary,
  useStreamSummary,
} from './hooks';

// Append exports: for components and pages that are part of the public API of this domain.

export { useRegisterShortcuts } from './hooks/useRegisterShortcuts';
export { useEntrySession } from './hooks/useEntrySession';

// Append:

export type { DailyTrailEntry, ChildAttendanceSummary } from './types';

export {
  useCurrentTermId,
  useStudentDailyTrail,
  useMyChildrenAttendance,
} from './hooks';

// Append:

export type {
  SnapshotReadiness,
  SnapshotVersion,
  SnapshotStudentRow,
  SnapshotVersionDetail,
  SnapshotDetail,
  PublishSnapshotResponse,
} from './types';

export {
  useSnapshotReadiness,
  useSnapshots,
  useSnapshotVersion,
  useSnapshot,
  usePublishSnapshot,
} from './hooks';