import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, UsersThree } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTeacherAllocations, useMyTimetable } from '../../hooks';
import { WorkloadPill } from '../allocation/WorkloadPill';
import { TodayTimeline } from '../timetable/TodayTimeline';
import type { PublishedTimetableSlot } from '../../types';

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
  const me = useMyUserId();
  const allocs = useTeacherAllocations(me.data ?? undefined);
  const timetable = useMyTimetable();

  // For each of today's slots, we want to show teacher name (self or substitute)
  // The TeacherTimetable RPC returns slots with sufficient info for the timeline.
  // But TodayTimeline expects PublishedTimetableSlot shape. Convert:

  const todaySlots: PublishedTimetableSlot[] = useMemo(() => {
    if (!timetable.data) return [];
    return timetable.data.slots.map((s, idx) => ({
      slot_id: `${s.day_of_week}-${s.period_index}-${idx}`,
      day_of_week: s.day_of_week,
      period_index: s.period_index,
      subject_id: '',
      subject_name: s.subject_name,
      subject_code: s.subject_code,
      subject_color: s.subject_color,
      teacher_profile_id: me.data ?? '',
      teacher_name: s.is_substituting
        ? s.original_teacher_name ?? 'Unknown'
        : 'You',
      room_name: s.room_name,
      substitute: s.is_substituting
        ? { profile_id: me.data ?? '', name: 'You' }
        : null,
    }));
  }, [timetable.data, me.data]);

  if (allocs.isLoading || !allocs.data) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (allocs.data.allocations.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {!timetable.isLoading && todaySlots.length > 0 ? (
        <TodayTimeline
          slots={todaySlots}
          title="Today's classes"
          linkTo="/teaching/timetable/me"
          linkLabel="My week"
          compact
        />
      ) : null}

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
          {Array.from(
            allocs.data.allocations.reduce((m, a) => {
              const arr = m.get(a.subject_id) ?? [];
              arr.push(a);
              m.set(a.subject_id, arr);
              return m;
            }, new Map<string, typeof allocs.data.allocations>()),
          )
            .slice(0, 4)
            .map(([subjectId, rows]) => {
              const first = rows[0];
              if (!first) return null;
              const totalPeriods = rows.reduce((s, r) => s + r.periods_per_week, 0);
              const streamNames = Array.from(new Set(rows.map((r) => r.stream_name)));
              return (
                <div
                  key={subjectId}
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
    </div>
  );
}