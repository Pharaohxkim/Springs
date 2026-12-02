import { Avatar } from '@/foundation/design';
import { cn } from '@/foundation/design';
import { StaffStatusBadge } from './StaffStatusBadge';
import type { StaffListItem } from '../types';

export interface StaffRowProps {
  staff: StaffListItem;
  active: boolean;
  onActivate: () => void;
}

export function StaffRow({ staff, active, onActivate }: StaffRowProps) {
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
        'flex items-start gap-3 px-3 py-2.5 rounded-md cursor-pointer',
        'transition-colors duration-fast',
        active
          ? 'bg-petrol/8 border-l-2 border-petrol'
          : 'hover:bg-paper-sunk/60 border-l-2 border-transparent',
      )}
    >
      <Avatar name={staff.full_name} seed={staff.id} size={36} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-small font-medium text-ink truncate">
            {staff.full_name}
          </span>
          <StaffStatusBadge isActive={staff.is_active} />
        </div>
        <div className="mt-0.5 text-caption text-ink-muted truncate">
          {staff.position}
          {staff.department ? ` · ${staff.department}` : ''}
        </div>
        <div className="mt-0.5 text-caption text-ink-muted tabular-nums truncate">
          {staff.employee_number ?? '—'}
        </div>
      </div>
    </div>
  );
}