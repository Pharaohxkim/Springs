import { useState } from 'react';
import { CaretRight, UserSwitch } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { cn } from '@/foundation/design';
import { WorkloadPill } from './WorkloadPill';
import type { AllocationRow } from '../../types';

export interface AllocationByTeacherGroupProps {
  teacherProfileId: string;
  teacherName: string;
  teacherPosition: string;
  allocations: AllocationRow[];
  showTeacherLink: boolean;
}

export function AllocationByTeacherGroup({
  teacherProfileId,
  teacherName,
  teacherPosition,
  allocations,
  showTeacherLink,
}: AllocationByTeacherGroupProps) {
  const [open, setOpen] = useState(true);

  const totalPeriods = allocations.reduce((s, a) => s + a.periods_per_week, 0);
  const streamCount = new Set(allocations.map((a) => a.stream_id)).size;

  return (
    <section className="bg-paper-raised border border-line rounded-md overflow-hidden">
      <header
        className="flex items-center justify-between gap-2 px-4 py-2.5 bg-paper-sunk/40 border-b border-line cursor-pointer select-none"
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
              <span className="text-small font-medium text-ink">{teacherName}</span>
              <span className="text-caption text-ink-muted">{teacherPosition}</span>
            </div>
            <div className="text-caption text-ink-muted mt-0.5 tabular-nums">
              {streamCount} stream{streamCount === 1 ? '' : 's'} ·{' '}
              {allocations.length} subject{allocations.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <WorkloadPill periods={totalPeriods} />
          {showTeacherLink ? (
            <Link
              to={`/teaching/allocations/teacher/${teacherProfileId}`}
              onClick={(e) => e.stopPropagation()}
              className="text-caption text-petrol hover:underline"
            >
              Open
            </Link>
          ) : null}
        </div>
      </header>

      {open ? (
        <table className="w-full">
          <thead>
            <tr className="text-left bg-paper-sunk/20">
              <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Stream
              </th>
              <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Subject
              </th>
              <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-24">
                Periods
              </th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((a) => (
              <tr
                key={a.id}
                className="border-t border-line hover:bg-paper-sunk/30 transition-colors duration-fast"
              >
                <td className="px-4 py-2 text-small text-ink">
                  {a.stream_name}
                  <span className="text-caption text-ink-muted ml-1.5">{a.grade_name}</span>
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: a.subject_color }}
                      aria-hidden
                    />
                    <span className="text-small text-ink">{a.subject_name}</span>
                    {a.has_active_substitute ? (
                      <span title="Substitute active" className="text-state-warn">
                        <UserSwitch size={11} weight="bold" />
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-2 text-right text-small tabular-nums text-ink">
                  {a.periods_per_week}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}