import { ArrowsDownUp, WarningCircle, UsersThree, ClockCounterClockwise } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import type { TeacherWorkloadItem } from '../../types';

export interface WorkloadSummaryCardsProps {
  teachers: TeacherWorkloadItem[];
  loading: boolean;
}

const SOFT_MIN = 12;
const SOFT_MAX = 30;

export function WorkloadSummaryCards({ teachers, loading }: WorkloadSummaryCardsProps) {
  const totalTeachers = teachers.length;
  const overLoaded = teachers.filter((t) => t.total_periods > SOFT_MAX).length;
  const underLoaded = teachers.filter((t) => t.total_periods < SOFT_MIN).length;
  const totalPeriods = teachers.reduce((s, t) => s + t.total_periods, 0);

  const cards = [
    {
      label: 'Teachers teaching',
      value: totalTeachers,
      icon: UsersThree,
      tone: 'neutral' as const,
    },
    {
      label: 'Total periods',
      value: totalPeriods,
      icon: ClockCounterClockwise,
      tone: 'neutral' as const,
    },
    {
      label: 'Over-loaded',
      value: overLoaded,
      hint: `> ${SOFT_MAX}/week`,
      icon: WarningCircle,
      tone: overLoaded > 0 ? ('warn' as const) : ('neutral' as const),
    },
    {
      label: 'Under-loaded',
      value: underLoaded,
      hint: `< ${SOFT_MIN}/week`,
      icon: ArrowsDownUp,
      tone: underLoaded > 0 ? ('warn' as const) : ('neutral' as const),
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div key={c.label} className="bg-paper-raised border border-line rounded-md p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                {c.label}
              </span>
              <Icon
                size={14}
                className={
                  c.tone === 'warn' ? 'text-state-warn' : 'text-ink-muted'
                }
              />
            </div>
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div
                className={`text-h2 font-display tabular-nums ${
                  c.tone === 'warn' ? 'text-state-warn' : 'text-ink'
                }`}
              >
                {c.value}
              </div>
            )}
            {c.hint ? (
              <div className="text-caption text-ink-muted mt-0.5">{c.hint}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}