import type { Ref } from 'react';
import { Avatar, cn, listRowFeedback } from '@/foundation/design';
import { StudentStatusBadge } from './StudentStatusBadge';
import { MedicalAlertBadge } from './MedicalAlertBadge';
import type { StudentListItem } from '../types';
import { formatStreamLabel } from '../constants';

export interface StudentRowProps {
  student: StudentListItem;
  selected: boolean;
  active: boolean;
  canReadProfile: boolean;
  canReadMedical: boolean;
  onToggleSelected: () => void;
  onActivate: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  layout?: 'list' | 'card';
}

export function StudentRow({
  student,
  selected,
  active,
  canReadProfile,
  canReadMedical,
  onToggleSelected,
  onActivate,
  buttonRef,
  layout = 'list',
}: StudentRowProps) {
  return (
    <div
      role="listitem"
      data-selected={selected || undefined}
      data-active={active || undefined}
      className={cn(
        'group flex items-stretch gap-1 rounded-md border',
        layout === 'card' && 'border-line bg-paper-raised p-1',
        layout === 'list' && 'border-transparent border-l-2',
        listRowFeedback({ selected, active }),
        layout === 'card' && selected && 'border-brass shadow-elev1',
        layout === 'card' && active && !selected && 'border-petrol/60',
        layout === 'card' && active && selected && 'border-l-2 border-l-petrol',
        layout === 'list' && selected && 'border-brass',
        layout === 'list' && active && 'border-l-petrol',
      )}
    >
      <label
        className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-paper-sunk focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelected}
          className="h-4 w-4"
          aria-label={`Select ${student.full_name}`}
        />
      </label>
      <button
        ref={buttonRef}
        type="button"
        onClick={onActivate}
        aria-pressed={active}
        aria-label={`Open ${student.full_name}'s profile or preview`}
        className={cn(
          'press flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md p-2.5 text-left transition-colors duration-fast ease-standard motion-reduce:transition-none',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
        )}
      >
        <Avatar
          name={student.full_name}
          seed={student.id}
          src={canReadProfile ? student.photo_url : null}
          size={40}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-small font-medium text-ink truncate">{student.full_name}</span>
            <span className="flex shrink-0 items-center gap-1.5">
              <StudentStatusBadge status={student.status} />
              {canReadMedical && student.medical_alert ? <MedicalAlertBadge compact /> : null}
            </span>
          </div>
          <div className="mt-1 flex min-w-0 items-center gap-2 text-caption text-ink-muted">
            <span className="shrink-0 font-mono tabular-nums">{student.admission_number}</span>
            <span aria-hidden>·</span>
            <span className={cn('truncate', !student.stream_name && 'text-state-warn')}>
              {formatStreamLabel(student.grade_name, student.stream_name) ?? 'No stream assigned'}
            </span>
          </div>
        </div>
        {layout === 'card' && canReadProfile && student.age !== null ? (
          <span className="shrink-0 rounded-sm bg-paper-sunk px-2 py-1 text-caption text-ink-muted tabular-nums">
            {student.age}y
          </span>
        ) : null}
      </button>
    </div>
  );
}
