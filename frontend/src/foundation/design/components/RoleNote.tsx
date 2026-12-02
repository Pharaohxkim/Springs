import { Info } from '@phosphor-icons/react';
import { useMyScope, type MyScope } from '@/foundation/session/useMyScope';

const COPY: Record<string, (scope: MyScope) => string | null> = {
  students: (scope) => {
    if (scope.is_self_only) {
      return scope.student_ids.length > 0
        ? 'Showing the students you are linked to.'
        : 'No students are currently linked to you.';
    }
    if (scope.stream_ids.length > 0) {
      return `Showing students in your stream${scope.stream_ids.length === 1 ? '' : 's'}.`;
    }
    if (scope.subject_ids.length > 0) {
      return 'Showing students in your allocated subjects.';
    }
    if (scope.is_scoped) return 'No students are currently linked or assigned to you.';
    return null;
  },
  guardians: (scope) => {
    if (scope.is_self_only) return 'Showing your guardian records.';
    if (scope.stream_ids.length > 0) return 'Showing guardians of students in your streams.';
    if (scope.is_scoped) return 'No guardians are currently linked to your students.';
    return null;
  },
  alumni: (scope) => {
    if (scope.is_self_only) {
      return scope.student_ids.length > 0
        ? 'Showing alumni linked to you.'
        : 'No alumni are currently linked to you.';
    }
    if (scope.stream_ids.length > 0) return 'Showing alumni from your streams.';
    if (scope.is_scoped) return 'No alumni are currently linked to your assignments.';
    return null;
  },
  staff: () => null, // staff directory is not scoped
};

export interface RoleNoteProps {
  entity?: keyof typeof COPY;
  hint?: string;
}

export function RoleNote({ entity, hint }: RoleNoteProps) {
  const { scope } = useMyScope();

  if (!scope) return null;
  if (scope.is_admin) return null;

  const text =
    hint ??
    (entity ? COPY[entity]?.(scope) : null) ??
    (scope.is_self_only ? 'Showing records linked to you.' : null);

  if (!text) return null;

  return (
    <div
      role="note"
      className="inline-flex items-center gap-2 rounded-md border border-line bg-paper-sunk/60 px-3 py-2 text-caption text-ink-muted mb-4"
    >
      <Info size={14} weight="bold" className="shrink-0" />
      <span>{text}</span>
    </div>
  );
}