import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import { DAY_SHORT } from '../../constants';
import type { PublishedTimetableSlot } from '../../types';

export interface TodayTimelineProps {
  slots: PublishedTimetableSlot[];
  title?: string;
  linkTo?: string;
  linkLabel?: string;
  emptyCopy?: string;
  compact?: boolean;
}

export function TodayTimeline({
  slots,
  title,
  linkTo,
  linkLabel = 'Full week',
  emptyCopy = 'No classes scheduled today.',
  compact = false,
}: TodayTimelineProps) {
  const today = new Date();
  const dow = today.getDay() === 0 ? 7 : today.getDay(); // ISO: Mon=1

  const timedSlots = useMemo(() => {
    // Attach period times from the slots themselves — the parent passes
    // slots already filtered to today
    return slots
      .filter((s) => s.day_of_week === dow)
      .sort((a, b) => a.period_index - b.period_index);
  }, [slots, dow]);

  if (timedSlots.length === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        {title ? (
          <h3 className="text-h4 font-display text-ink mb-2">{title}</h3>
        ) : null}
        <p className="text-small text-ink-muted">{emptyCopy}</p>
      </div>
    );
  }

  return (
    <div className="bg-paper-raised border border-line rounded-md p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          {title ? (
            <h3 className="text-h4 font-display text-ink">{title}</h3>
          ) : null}
          <p className="text-caption text-ink-muted">
            Today · {DAY_SHORT[dow]}, {today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
          </p>
        </div>
        {linkTo ? (
          <Link to={linkTo} className="text-caption text-petrol hover:underline inline-flex items-center gap-1">
            {linkLabel}
            <ArrowRight size={11} weight="bold" />
          </Link>
        ) : null}
      </div>

      <ul className="flex flex-col">
        {timedSlots.slice(0, compact ? 3 : 8).map((s, idx, arr) => {
          return (
            <li
              key={`${s.day_of_week}-${s.period_index}`}
              className={cn(
                'flex items-center gap-3 py-2',
                idx < arr.length - 1 ? 'border-b border-line' : '',
              )}
            >
              <div
                className="w-1.5 self-stretch rounded-sm shrink-0"
                style={{ backgroundColor: s.subject_color }}
                aria-hidden
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-small font-medium text-ink truncate">
                    {s.subject_name}
                  </span>
                  {s.substitute ? (
                    <span className="text-caption text-state-warn">
                      sub: {s.substitute.name.split(' ')[0]}
                    </span>
                  ) : null}
                </div>
                <div className="text-caption text-ink-muted truncate">
                  {s.substitute ? (
                    <>
                      <span className="line-through opacity-60">{s.teacher_name}</span>
                      {' → '}
                      <span className="text-ink">{s.substitute.name}</span>
                    </>
                  ) : (
                    s.teacher_name
                  )}
                  {s.room_name ? ` · ${s.room_name}` : ''}
                </div>
              </div>
              <span className="text-caption text-ink-muted tabular-nums shrink-0">
                P{s.period_index}
              </span>
            </li>
          );
        })}
        {compact && timedSlots.length > 3 ? (
          <li className="text-caption text-ink-muted pt-2">
            +{timedSlots.length - 3} more period{timedSlots.length - 3 === 1 ? '' : 's'}
          </li>
        ) : null}
      </ul>
    </div>
  );
}