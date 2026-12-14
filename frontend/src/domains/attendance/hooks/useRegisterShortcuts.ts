import { useEffect, useRef } from 'react';
import type { AttendanceStatus } from '../types';

export type RegisterShortcutAction =
  | { type: 'set-status'; status: AttendanceStatus; studentId: string }
  | { type: 'navigate'; direction: 'up' | 'down' }
  | { type: 'advance'; status: AttendanceStatus }
  | { type: 'save' }
  | { type: 'help' }
  | { type: 'escape' };

export interface UseRegisterShortcutsArgs {
  enabled: boolean;
  focusedIndex: number;
  studentIds: string[];
  onAction: (action: RegisterShortcutAction) => void;
}

function isTextInputFocused(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return false;
}

/**
 * Registers keyboard shortcuts for the register entry page.
 * Skips when the user is typing in an input (reason field, etc).
 *
 * Shortcuts (case-insensitive):
 *   P  — mark focused student present, advance down
 *   A  — mark focused student absent, advance down
 *   L  — mark focused student late, advance down
 *   ↓ / j  — navigate down
 *   ↑ / k  — navigate up
 *   Ctrl+S / ⌘+S — force save
 *   ?          — toggle help
 *   Escape     — close help / blur
 */
export function useRegisterShortcuts({
  enabled,
  focusedIndex,
  studentIds,
  onAction,
}: UseRegisterShortcutsArgs): void {
  const ref = useRef({ focusedIndex, studentIds, onAction });
  ref.current = { focusedIndex, studentIds, onAction };

  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          ref.current.onAction({ type: 'save' });
        }
        return;
      }
      if (e.altKey) return;

      if (e.key === 'Escape') {
        ref.current.onAction({ type: 'escape' });
        return;
      }

      // Don't fire single-letter shortcuts while typing in a field
      if (isTextInputFocused()) return;

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const { focusedIndex: idx, studentIds: ids, onAction: act } = ref.current;
      const currentStudentId = ids[idx];

      if (key === '?') {
        e.preventDefault();
        act({ type: 'help' });
        return;
      }
      if (key === 'p') {
        e.preventDefault();
        act({ type: 'advance', status: 'present' });
        return;
      }
      if (key === 'a') {
        e.preventDefault();
        act({ type: 'advance', status: 'absent' });
        return;
      }
      if (key === 'l') {
        e.preventDefault();
        act({ type: 'advance', status: 'late' });
        return;
      }
      if (key === 'ArrowDown' || key === 'j') {
        e.preventDefault();
        act({ type: 'navigate', direction: 'down' });
        return;
      }
      if (key === 'ArrowUp' || key === 'k') {
        e.preventDefault();
        act({ type: 'navigate', direction: 'up' });
        return;
      }

      // Silently ignore if no current student (e.g. roster empty)
      void currentStudentId;
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled]);
}