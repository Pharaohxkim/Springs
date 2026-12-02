import { useState } from 'react';
import { Warning, WarningOctagon, CaretRight } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import type { TimetableConflict } from '../../types';

export interface ConflictsPanelProps {
  blocking: TimetableConflict[];
  warnings: TimetableConflict[];
  onJumpToSlot?: (day: number, period: number) => void;
}

export function ConflictsPanel({ blocking, warnings, onJumpToSlot }: ConflictsPanelProps) {
  const [open, setOpen] = useState(true);

  if (blocking.length === 0 && warnings.length === 0) {
    return (
      <div className="rounded-md border border-line bg-state-ok/5 p-3 text-small text-state-ok flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-state-ok" />
        No conflicts. Ready to publish.
      </div>
    );
  }

  return (
    <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-paper-sunk/40 hover:bg-paper-sunk transition-colors duration-fast"
      >
        <div className="flex items-center gap-3">
          <CaretRight
            size={12}
            weight="bold"
            className={cn(
              'text-ink-muted transition-transform duration-fast',
              open && 'rotate-90',
            )}
          />
          {blocking.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-small font-medium text-state-danger">
              <WarningOctagon size={14} weight="fill" />
              {blocking.length} blocking conflict{blocking.length === 1 ? '' : 's'}
            </span>
          ) : null}
          {warnings.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-small text-state-warn">
              <Warning size={14} weight="fill" />
              {warnings.length} warning{warnings.length === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>
      </button>

      {open ? (
        <div className="divide-y divide-line">
          {blocking.length > 0 ? (
            <section className="p-3">
              <div className="text-micro uppercase tracking-[0.08em] text-state-danger font-medium mb-2">
                Blocking — must resolve before publish
              </div>
              <ul className="flex flex-col gap-1.5">
                {blocking.map((c, i) => (
                  <li
                    key={`b-${i}`}
                    className="flex items-start gap-2 rounded-md border border-state-danger/20 bg-state-danger/5 px-2.5 py-1.5 text-caption"
                  >
                    <WarningOctagon size={12} weight="fill" className="text-state-danger shrink-0 mt-0.5" />
                    <span className="text-ink flex-1">{c.message}</span>
                    {onJumpToSlot && c.day_of_week != null && c.period_index != null ? (
                      <button
                        type="button"
                        onClick={() => onJumpToSlot(c.day_of_week!, c.period_index!)}
                        className="text-petrol hover:underline whitespace-nowrap shrink-0"
                      >
                        Jump
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {warnings.length > 0 ? (
            <section className="p-3">
              <div className="text-micro uppercase tracking-[0.08em] text-state-warn font-medium mb-2">
                Warnings — review before publish
              </div>
              <ul className="flex flex-col gap-1.5">
                {warnings.map((c, i) => (
                  <li
                    key={`w-${i}`}
                    className="flex items-start gap-2 rounded-md border border-state-warn/20 bg-state-warn/5 px-2.5 py-1.5 text-caption"
                  >
                    <Warning size={12} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
                    <span className="text-ink flex-1">{c.message}</span>
                    {onJumpToSlot && c.day_of_week != null && c.period_index != null ? (
                      <button
                        type="button"
                        onClick={() => onJumpToSlot(c.day_of_week!, c.period_index!)}
                        className="text-petrol hover:underline whitespace-nowrap shrink-0"
                      >
                        Jump
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}