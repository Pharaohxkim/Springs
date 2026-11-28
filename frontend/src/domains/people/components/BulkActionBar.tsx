import { ArrowsLeftRightIcon, FlagIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/foundation/design';
import { ExportButton } from '@/foundation/export';
import { cn } from '@/foundation/design';
import type { StudentListItem } from '../types';

export interface BulkActionBarProps {
  selectedCount: number;
  selected: StudentListItem[];
  onTransfer: () => void;
  onChangeStatus: () => void;
  onClear: () => void;
  className?: string;
}

export function BulkActionBar({
  selectedCount,
  selected,
  onTransfer,
  onChangeStatus,
  onClear,
  className,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div
      className={cn(
        'fixed inset-x-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 rounded-md border border-petrol/20 border-t-2 bg-paper-raised px-3 py-3 shadow-elev2',
        'md:static md:inset-auto md:z-auto md:flex-row md:items-center md:gap-2 md:rounded-none md:border-x-0 md:border-b-0 md:shadow-elev1',
        className,
      )}
      role="toolbar"
      aria-label="Bulk actions for selected students"
    >
      <div className="flex items-center justify-between gap-2 md:justify-start">
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center rounded-pill bg-petrol/10 px-2.5 py-1 text-caption font-medium text-petrol tabular-nums"
        >
          {selectedCount} selected
        </span>
        <button
          type="button"
          onClick={onClear}
          aria-label={`Clear selection of ${String(selectedCount)} ${selectedCount === 1 ? 'student' : 'students'}`}
          className="touch-target min-h-11 min-w-11 rounded-md p-1.5 text-ink-muted transition-colors duration-fast hover:bg-paper-sunk hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] press"
        >
          <XIcon size={14} weight="bold" />
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 md:ml-auto">
        <ExportButton
          label="Export"
          csv={{
            filename: `students-${new Date().toISOString().slice(0, 10)}.csv`,
            columns: [
              { key: 'admission_number', label: 'Admission' },
              { key: 'full_name', label: 'Name' },
              { key: 'grade_name', label: 'Grade' },
              { key: 'stream_name', label: 'Stream' },
              { key: 'status', label: 'Status' },
              { key: 'date_of_birth', label: 'DOB' },
            ],
            rows: selected.map((student) => ({
              admission_number: student.admission_number,
              full_name: student.full_name,
              grade_name: student.grade_name ?? '',
              stream_name: student.stream_name ?? '',
              status: student.status,
              date_of_birth: student.date_of_birth,
            })),
          }}
        />
        <Button variant="secondary" size="sm" onClick={onChangeStatus}>
          <FlagIcon size={14} weight="bold" />
          Change status
        </Button>
        <Button variant="primary" size="sm" onClick={onTransfer}>
          <ArrowsLeftRightIcon size={14} weight="bold" />
          Transfer
        </Button>
      </div>
    </div>
  );
}
