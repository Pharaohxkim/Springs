import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOfflineQuery } from '@/foundation/offline/hooks/useOfflineQuery';
import * as api from '../api';
import type {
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
  SchoolDayOverride,
  CurrentAcademicContext,
  TermReadinessEvaluation,
  ReadinessPhase,
} from '../types';

// ---------- Current academic context (the hook every downstream domain uses) ----------

export interface CurrentAcademicContextResult {
  year: CurrentAcademicContext['year'];
  term: CurrentAcademicContext['term'];
  isReady: boolean;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useCurrentAcademicContext(): CurrentAcademicContextResult {
  const query = useOfflineQuery<CurrentAcademicContext>({
    queryKey: ['academic', 'current'],
    queryFn: () => api.getCurrentAcademicContext(),
    cache: { domain: 'academic', entity: 'current', id: 'current', ttl_s: 3600 },
    staleTime: 5 * 60_000,
  });

  const data = query.data;
  return {
    year: data?.year ?? null,
    term: data?.term ?? null,
    isReady: !!(data?.year && data?.term),
    isLoading: query.isLoading,
    error: (query.error as Error | null) ?? null,
    refetch: async () => {
      await query.refetch();
    },
  };
}

// ---------- Years ----------

export function useYears(enabled = true) {
  return useOfflineQuery<AcademicYearListItem[]>({
    queryKey: ['academic', 'years'],
    queryFn: () => api.listYears(),
    cache: { domain: 'academic', entity: 'years', id: 'all', ttl_s: 3600 },
    staleTime: 60_000,
    enabled,
  });
}

export function useYear(yearId: string | undefined) {
  return useQuery<AcademicYearDetail>({
    queryKey: ['academic', 'year', yearId],
    queryFn: () => api.getYear(yearId!),
    enabled: !!yearId,
    staleTime: 30_000,
  });
}

export function useCreateYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: api.CreateYearArgs) => api.createYear(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'years'] });
      qc.invalidateQueries({ queryKey: ['academic', 'current'] });
    },
  });
}

export function useUpdateYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { yearId: string; patch: Parameters<typeof api.updateYear>[1] }) =>
      api.updateYear(args.yearId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'year', vars.yearId] });
      qc.invalidateQueries({ queryKey: ['academic', 'years'] });
    },
  });
}

export function useSetCurrentYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (yearId: string) => api.setCurrentYear(yearId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'years'] });
      qc.invalidateQueries({ queryKey: ['academic', 'current'] });
    },
  });
}

export function useLockYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (yearId: string) => api.lockYear(yearId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'years'] });
    },
  });
}

export function useUnlockYear() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (yearId: string) => api.unlockYear(yearId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'years'] });
    },
  });
}

// ---------- Terms ----------

export function useTerms(yearId: string | undefined) {
  return useOfflineQuery<AcademicTermSummary[]>({
    queryKey: ['academic', 'terms', yearId],
    queryFn: () => api.listTerms(yearId!),
    cache: { domain: 'academic', entity: 'terms', id: yearId ?? '', ttl_s: 3600 },
    staleTime: 60_000,
    enabled: !!yearId,
  });
}

export function useTerm(termId: string | undefined) {
  return useQuery<AcademicTermDetail>({
    queryKey: ['academic', 'term', termId],
    queryFn: () => api.getTerm(termId!),
    enabled: !!termId,
    staleTime: 30_000,
  });
}

export function useCreateTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: api.CreateTermArgs) => api.createTerm(args),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'terms', vars.year_id] });
      qc.invalidateQueries({ queryKey: ['academic', 'year', vars.year_id] });
    },
  });
}

export function useUpdateTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { termId: string; patch: Parameters<typeof api.updateTerm>[1] }) =>
      api.updateTerm(args.termId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'term', vars.termId] });
      qc.invalidateQueries({ queryKey: ['academic', 'current'] });
    },
  });
}

export function useSetCurrentTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (termId: string) => api.setCurrentTerm(termId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic'] });
    },
  });
}

export function useCloseTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { termId: string; reason: string | null }) =>
      api.closeTerm(args.termId, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'term', vars.termId] });
      qc.invalidateQueries({ queryKey: ['academic', 'current'] });
    },
  });
}

export function useReopenTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { termId: string; reason: string }) =>
      api.reopenTerm(args.termId, args.reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'term', vars.termId] });
      qc.invalidateQueries({ queryKey: ['academic', 'current'] });
    },
  });
}

export function useTermReadiness(termId: string | undefined, phase: ReadinessPhase) {
  return useQuery<TermReadinessEvaluation>({
    queryKey: ['academic', 'term-readiness', termId, phase],
    queryFn: () => api.evaluateTermChecks(termId!, phase),
    enabled: !!termId,
    staleTime: 15_000,
  });
}

// ---------- Grades ----------

export function useGrades() {
  return useOfflineQuery<AcademicGrade[]>({
    queryKey: ['academic', 'grades'],
    queryFn: () => api.listGrades(),
    cache: { domain: 'academic', entity: 'grades', id: 'all', ttl_s: 24 * 3600 },
    staleTime: 60 * 60_000,
  });
}

export function useToggleGrade() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { gradeId: string; isActive: boolean }) =>
      api.toggleGradeActive(args.gradeId, args.isActive),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'grades'] });
    },
  });
}

// ---------- Streams ----------

export function useStreams(args: api.ListStreamsArgs) {
  return useQuery<AcademicStreamListItem[]>({
    queryKey: ['academic', 'streams', args],
    queryFn: () => api.listStreams(args),
    staleTime: 30_000,
  });
}

export function useStream(streamId: string | undefined) {
  return useQuery<AcademicStreamDetail>({
    queryKey: ['academic', 'stream', streamId],
    queryFn: () => api.getStream(streamId!),
    enabled: !!streamId,
    staleTime: 30_000,
  });
}

export function useCreateStream() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: api.CreateStreamArgs) => api.createStream(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'streams'] });
      qc.invalidateQueries({ queryKey: ['academic', 'years'] });
    },
  });
}

export function useUpdateStream() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { streamId: string; patch: api.UpdateStreamPatch }) =>
      api.updateStream(args.streamId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'stream', vars.streamId] });
      qc.invalidateQueries({ queryKey: ['academic', 'streams'] });
    },
  });
}

export function useSetStreamActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { streamId: string; isActive: boolean }) =>
      api.setStreamActive(args.streamId, args.isActive),
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: ['academic', 'stream', vars.streamId] });
      void qc.invalidateQueries({ queryKey: ['academic', 'streams'] });
    },
  });
}

export function useSuggestStreamName() {
  return useMutation({
    mutationFn: (args: { yearId: string; gradeId: string }) =>
      api.suggestStreamName(args.yearId, args.gradeId),
  });
}

export function useCloneStreams() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { fromYearId: string; toYearId: string }) =>
      api.cloneStreams(args.fromYearId, args.toYearId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'streams'] });
    },
  });
}

// ---------- Calendar ----------

export function useEventTypes() {
  return useOfflineQuery<CalendarEventType[]>({
    queryKey: ['academic', 'event-types'],
    queryFn: () => api.listEventTypes(),
    cache: { domain: 'academic', entity: 'event-types', id: 'all', ttl_s: 24 * 3600 },
    staleTime: 60 * 60_000,
  });
}

export function useCreateEventType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { code: string; label: string }) =>
      api.createEventType(args.code, args.label),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'event-types'] });
    },
  });
}

export function useSetEventTypeActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { typeId: string; isActive: boolean }) =>
      api.setEventTypeActive(args.typeId, args.isActive),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'event-types'] });
    },
  });
}

export function useCalendarEvents(args: api.ListCalendarArgs) {
  return useOfflineQuery<CalendarEvent[]>({
    queryKey: ['academic', 'calendar', args],
    queryFn: () => api.listCalendar(args),
    cache: {
      domain: 'academic',
      entity: 'calendar',
      id: JSON.stringify(args),
      ttl_s: 900,
    },
    staleTime: 60_000,
    enabled: !!args.year_id,
  });
}

export function useCalendarEvent(eventId: string | undefined) {
  return useQuery<CalendarEventDetail>({
    queryKey: ['academic', 'calendar-event', eventId],
    queryFn: () => api.getCalendarEvent(eventId!),
    enabled: !!eventId,
    staleTime: 30_000,
  });
}

export function useCreateCalendarEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: api.CreateCalendarEventArgs) => api.createCalendarEvent(args),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'calendar'] });
    },
  });
}

export function useUpdateCalendarEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { eventId: string; patch: Record<string, unknown> }) =>
      api.updateCalendarEvent(args.eventId, args.patch),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['academic', 'calendar'] });
      qc.invalidateQueries({ queryKey: ['academic', 'calendar-event', vars.eventId] });
    },
  });
}

export function useDeleteCalendarEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => api.deleteCalendarEvent(eventId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'calendar'] });
    },
  });
}

// ---------- School days ----------

export function useSchoolDayOverrides(fromDate: string, toDate: string) {
  return useQuery<SchoolDayOverride[]>({
    queryKey: ['academic', 'school-day-overrides', fromDate, toDate],
    queryFn: () => api.listSchoolDayOverrides(fromDate, toDate),
    staleTime: 60_000,
  });
}

export function useSetSchoolDayOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { date: string; isSchoolDay: boolean; reason: string }) =>
      api.setSchoolDayOverride(args.date, args.isSchoolDay, args.reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'school-day-overrides'] });
    },
  });
}

export function useClearSchoolDayOverride() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (date: string) => api.clearSchoolDayOverride(date),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['academic', 'school-day-overrides'] });
    },
  });
}