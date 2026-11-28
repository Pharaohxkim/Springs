import { Avatar, cn, listRowFeedback } from '@/foundation/design';
import { PhoneIcon, UsersThreeIcon } from '@phosphor-icons/react';
import type { GuardianListItem } from '../types';

export interface GuardianRowProps {
  guardian: GuardianListItem;
  active: boolean;
  onActivate: () => void;
}

export function GuardianRow({ guardian, active, onActivate }: GuardianRowProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onActivate();
        }
      }}
      aria-pressed={active}
      className={cn(
        'press flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-md border-l-2 border-l-transparent px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
        active && 'border-l-petrol',
        listRowFeedback({ active }),
      )}
    >
      <Avatar name={guardian.full_name} seed={guardian.id} size={40} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-small font-medium text-ink truncate">
            {guardian.full_name}
          </span>
          {guardian.relationship_default ? (
            <span className="text-caption text-ink-muted capitalize">
              {guardian.relationship_default}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-caption text-ink-muted tabular-nums">
          <PhoneIcon size={11} weight="bold" />
          <span>{guardian.primary_phone}</span>
        </div>
        {guardian.linked_students_count > 0 ? (
          <div className="mt-0.5 flex items-center gap-1 text-caption text-ink-muted">
            <UsersThreeIcon size={11} weight="bold" />
            <span>
              {guardian.linked_students_count} student
              {guardian.linked_students_count === 1 ? '' : 's'}
            </span>
          </div>
        ) : (
          <div className="mt-0.5 text-caption text-state-warn">No students linked</div>
        )}
      </div>
    </div>
  );
}