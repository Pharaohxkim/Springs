import { Avatar } from '@/foundation/design';
import { cn } from '@/foundation/design';
import { StudentStatusBadge } from './StudentStatusBadge';
import { MedicalAlertBadge } from './MedicalAlertBadge';
import type { StudentListItem } from '../types';

export interface StudentRowProps {
  student: StudentListItem;
  selected: boolean;
  active: boolean;
  onToggleSelected: () => void;
  onActivate: () => void;
}

export function StudentRow({
  student,
  selected,
  active,
  onToggleSelected,
  onActivate,
}: StudentRowProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
      className={cn(
        'group flex items-start gap-3 px-3 py-2.5 rounded-md cursor-pointer',
        'transition-colors duration-fast',
        active
          ? 'bg-petrol/8 border-l-2 border-petrol'
          : 'hover:bg-paper-sunk/60 border-l-2 border-transparent',
      )}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => {
          e.stopPropagation();
          onToggleSelected();
        }}
        onClick={(e) => e.stopPropagation()}
        className="mt-1.5 shrink-0"
        aria-label={`Select ${student.full_name}`}
      />
      <Avatar name={student.full_name} seed={student.id} size={36} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-small font-medium text-ink truncate">
            {student.full_name}
          </span>
          <StudentStatusBadge status={student.status} />
          {student.medical_alert ? <MedicalAlertBadge compact /> : null}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-caption text-ink-muted truncate">
          <span className="tabular-nums">{student.admission_number}</span>
          {student.stream_name ? (
            <>
              <span aria-hidden>·</span>
              <span>{student.grade_name} · {student.stream_name}</span>
            </>
          ) : (
            <>
              <span aria-hidden>·</span>
              <span className="text-state-warn">No stream</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}