import { ArrowsLeftRight, Flag, DownloadSimple, X } from '@phosphor-icons/react';
import { Button, ExportButton } from '@/foundation/design';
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
        'flex items-center gap-2 px-3 py-2.5 border-t border-line bg-paper-raised shadow-elev1',
        className,
      )}
    >
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        className="rounded-md p-1.5 text-ink-muted hover:bg-paper-sunk hover:text-ink transition-colors duration-fast press"
      >
        <X size={14} weight="bold" />
      </button>
      <span className="text-small text-ink tabular-nums">
        {selectedCount} selected
      </span>
      <div className="ml-auto flex items-center gap-2">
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
            rows: selected as unknown as Array<Record<string, unknown>>,
          }}
          variant="secondary"
        />
        <Button variant="secondary" size="sm" onClick={onChangeStatus}>
          <Flag size={14} weight="bold" />
          Change status
        </Button>
        <Button variant="primary" size="sm" onClick={onTransfer}>
          <ArrowsLeftRight size={14} weight="bold" />
          Transfer
        </Button>
      </div>
    </div>
  );
}