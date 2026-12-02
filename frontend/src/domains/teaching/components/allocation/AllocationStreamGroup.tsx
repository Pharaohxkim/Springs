import { useState } from 'react';
import { CaretRight, WarningCircle } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { Button, cn } from '@/foundation/design';
import { AllocationRow } from './AllocationRow';
import { WorkloadPill } from './WorkloadPill';
import type { AllocationRow as AllocationRowData, StreamMeta } from '../../types';

export interface AllocationStreamGroupProps {
  meta: StreamMeta;
  allocations: AllocationRowData[];
  editable: boolean;
  onOpenDetail: (allocation: AllocationRowData) => void;
  onChanged: () => void;
  /** Stream editor link for admins */
  showStreamEditorLink: boolean;
}

export function AllocationStreamGroup({
  meta,
  allocations,
  editable,
  onOpenDetail,
  onChanged,
  showStreamEditorLink,
}: AllocationStreamGroupProps) {
  const [open, setOpen] = useState(true);

  const unassigned = meta.curriculum_subject_count - allocations.length;
  const hasIssues = unassigned > 0;

  return (
    <section className="bg-paper-raised border border-line rounded-md overflow-hidden">
      <header
        className={cn(
          'flex items-center justify-between gap-2 px-4 py-2.5 bg-paper-sunk/40',
          'border-b border-line cursor-pointer select-none',
        )}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <CaretRight
            size={14}
            weight="bold"
            className={cn(
              'text-ink-muted transition-transform duration-fast',
              open && 'rotate-90',
            )}
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-small font-medium text-ink">{meta.stream_name}</span>
              <span className="text-caption text-ink-muted">{meta.grade_name}</span>
            </div>
            <div className="text-caption text-ink-muted mt-0.5 tabular-nums">
              {allocations.length} of {meta.curriculum_subject_count} subjects assigned
              {hasIssues ? (
                <span className="ml-2 inline-flex items-center gap-1 text-state-warn">
                  <WarningCircle size={11} weight="fill" />
                  {unassigned} unassigned
                </span>
              ) : null}
            </div>
          </div>
        </div>
        {showStreamEditorLink ? (
          <Link
            to={`/teaching/allocations/stream/${meta.stream_id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-caption text-petrol hover:underline"
          >
            Open editor
          </Link>
        ) : null}
      </header>

      {open ? (
        allocations.length === 0 ? (
          <div className="px-4 py-6 text-center text-small text-ink-muted">
            No allocations yet. Use the editor to assign teachers.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left bg-paper-sunk/20">
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Subject
                </th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Teacher
                </th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-24">
                  Periods
                </th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-24">
                  Status
                </th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {allocations.map((a) => (
                <AllocationRow
                  key={a.id}
                  allocation={a}
                  editable={editable}
                  onOpenDetail={() => onOpenDetail(a)}
                  onChanged={onChanged}
                />
              ))}
            </tbody>
          </table>
        )
      ) : null}
    </section>
  );
}