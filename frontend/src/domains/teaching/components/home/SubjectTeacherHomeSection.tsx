import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, UsersThree } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import { useMyScope } from '@/foundation/session/useMyScope';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTeacherAllocations } from '../../hooks';
import { WorkloadPill } from '../allocation/WorkloadPill';

function useMyUserId() {
  return useQuery<string | null>({
    queryKey: ['foundation', 'my-user-id'],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user?.id ?? null;
    },
    staleTime: Infinity,
  });
}

export function SubjectTeacherHomeSection() {
  const scope = useMyScope();
  const me = useMyUserId();
  const allocs = useTeacherAllocations(me.data ?? undefined);

  const grouped = useMemo(() => {
    if (!allocs.data) return [];
    const map = new Map<string, typeof allocs.data.allocations>();
    for (const a of allocs.data.allocations) {
      const arr = map.get(a.subject_id) ?? [];
      arr.push(a);
      map.set(a.subject_id, arr);
    }
    return Array.from(map.values());
  }, [allocs.data]);

  if (allocs.isLoading || !allocs.data) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (allocs.data.allocations.length === 0) {
    return null;
  }

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <div>
          <h2 className="text-h3 font-display text-ink">My teaching</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {allocs.data.summary.stream_count} stream
            {allocs.data.summary.stream_count === 1 ? '' : 's'} ·{' '}
            {allocs.data.summary.subject_count} subject
            {allocs.data.summary.subject_count === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <WorkloadPill periods={allocs.data.summary.total_periods} />
          <Link
            to="/teaching/allocations"
            className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
          >
            Full view
            <ArrowRight size={11} weight="bold" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {grouped.slice(0, 4).map((rows) => {
          const first = rows[0];
          const totalPeriods = rows.reduce((s, r) => s + r.periods_per_week, 0);
          const streamNames = Array.from(new Set(rows.map((r) => r.stream_name)));
          return (
            <div
              key={first.subject_id}
              className="rounded-md border border-line bg-paper p-3 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="inline-block h-3 w-3 rounded-sm shrink-0"
                    style={{ backgroundColor: first.subject_color }}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <div className="text-small font-medium text-ink truncate">
                      {first.subject_name}
                    </div>
                    <div className="text-caption text-ink-muted font-mono">
                      {first.subject_code}
                    </div>
                  </div>
                </div>
                <span className="text-caption tabular-nums text-ink-muted shrink-0">
                  {totalPeriods}/wk
                </span>
              </div>
              <div className="flex items-center gap-2 text-caption text-ink-muted">
                <UsersThree size={11} weight="bold" />
                {streamNames.slice(0, 3).join(', ')}
                {streamNames.length > 3 ? ` +${streamNames.length - 3}` : ''}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}