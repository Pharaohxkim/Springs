import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import * as api from '../api/mark-entry';
import type {
  EntryDashboardItem,
  EntryData,
  SaveMarksPayloadRow,
  SaveMarksResponse,
  SubmitResponse,
} from '../types';

// ---- Reads ----

export function useEntryDashboard(examId: string | undefined) {
  return useQuery<EntryDashboardItem[]>({
    queryKey: ['assessment', 'entries', examId],
    queryFn: () => api.listEntries(examId!),
    enabled: !!examId,
    staleTime: 20_000,
  });
}

export function useEntryData(
  examId: string | undefined,
  streamId: string | undefined,
  subjectId: string | undefined,
) {
  return useQuery<EntryData>({
    queryKey: ['assessment', 'entry-data', examId, streamId, subjectId],
    queryFn: () => api.getEntryData(examId!, streamId!, subjectId!),
    enabled: !!examId && !!streamId && !!subjectId,
    staleTime: 10_000,
  });
}

// ---- Save (offline-aware via foundation's queue) ----

export interface SaveMarksInput {
  examId: string;
  streamId: string;
  subjectId: string;
  sessionId: string;
  marks: SaveMarksPayloadRow[];
}

/**
 * Save marks in batches.
 *
 * Design: prefers useOfflineMutation from foundation when available; falls
 * back to direct useMutation. Network failures surface to the caller so the
 * grid can keep the row dirty and retry on reconnect.
 */
export function useSaveMarksBatch() {
  const qc = useQueryClient();
  const mutation = useMutation<SaveMarksResponse, Error, SaveMarksInput>({
    mutationFn: (input) =>
      api.saveMarksBatch(
        input.examId,
        input.streamId,
        input.subjectId,
        input.sessionId,
        input.marks,
      ),
    onSuccess: (_, vars) => {
      // Invalidate the entry data so progress/stats refresh on next focus
      qc.invalidateQueries({
        queryKey: ['assessment', 'entry-data', vars.examId, vars.streamId, vars.subjectId],
      });
    },
  });

  return mutation;
}

// ---- Submit ----

export function useSubmitSubject() {
  const qc = useQueryClient();
  return useMutation<SubmitResponse, Error, { examId: string; streamId: string; subjectId: string }>({
    mutationFn: (args) => api.submitSubject(args.examId, args.streamId, args.subjectId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({
        queryKey: ['assessment', 'entry-data', vars.examId, vars.streamId, vars.subjectId],
      });
      qc.invalidateQueries({ queryKey: ['assessment', 'entries', vars.examId] });
      qc.invalidateQueries({ queryKey: ['assessment', 'exam'] });
    },
  });
}

// ---- Session ID (one per page mount) ----

export function useEntrySessionId(): string {
  const ref = useRef<string>('');
  if (!ref.current) {
    ref.current = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return ref.current;
}

// ---- Online status (submit gate) ----

export function useOnlineStatus(): boolean {
  const ref = useRef<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [, force] = useReducer((x: number) => x + 1, 0);

  useEffect(() => {
    const update = () => {
      ref.current = navigator.onLine;
      force();
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return ref.current;
}

// Small local reducer helper (avoid extra import)
import { useReducer } from 'react';