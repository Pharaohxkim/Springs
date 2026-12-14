import { useRef } from 'react';

/**
 * Generates and holds a stable session UUID for the lifetime of the entry page
 * Used as the `session_id` for attendance_audit_batches batching.
 */
export function useEntrySession(): string {
  const ref = useRef<string>('');
  if (!ref.current) {
    ref.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return ref.current;
}