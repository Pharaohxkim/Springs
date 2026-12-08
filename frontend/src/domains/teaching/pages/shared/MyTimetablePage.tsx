import { useState } from 'react';
import { CaretLeft, CaretRight, CalendarBlank } from '@phosphor-icons/react';
import { Navigate } from 'react-router-dom';
import {
  PageHeader, Button, Skeleton, EmptyState, RuledRule,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCan } from '@/foundation/permissions';
import { useMyTimetable } from '../../hooks';
import { TeacherWeekGrid } from '../../components/timetable/TeacherWeekGrid';

function mondayOfWeek(offset: number): string {
  const d = new Date();
  const dow = d.getDay() === 0 ? 7 : d.getDay();
  d.setDate(d.getDate() - (dow - 1) + offset * 7);
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function MyTimetablePage() {
  const { allowed, loading } = useCan('teaching.allocation.read');

  if (loading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }

  if (!allowed) return <Navigate to="/teaching/timetable" replace />;

  return <TeachingMyTimetable />;
}

function TeachingMyTimetable() {
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStart = mondayOfWeek(weekOffset);
  const { data, isLoading } = useMyTimetable(weekStart);

  const weekLabel = data
    ? `${new Date(data.week_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} – ${new Date(data.week_end).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`
    : '';

  return (
    <PageWrapper size="full">
      <PageHeader
        title="My timetable"
        subtitle={data ? `${data.teacher.position} · ${weekLabel}` : 'Loading…'}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'My timetable' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setWeekOffset((o) => o - 1)}>
              <CaretLeft size={14} weight="bold" />
              Previous
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setWeekOffset(0)}
              disabled={weekOffset === 0}
            >
              This week
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setWeekOffset((o) => o + 1)}>
              Next
              <CaretRight size={14} weight="bold" />
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : !data ? (
        <EmptyState
          title="Could not load your timetable"
          action={<Button variant="secondary" onClick={() => setWeekOffset(0)}>Refresh</Button>}
        />
      ) : data.slots.length === 0 ? (
        <EmptyState
          title="No scheduled classes this week"
          description="Once the administrator publishes your stream timetables, your schedule will appear here."
          action={<CalendarBlank size={48} className="text-ink-faint mx-auto" />}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4 text-caption text-ink-muted">
            <span>
              <strong className="text-ink tabular-nums">{data.slots.length}</strong>{' '}
              period{data.slots.length === 1 ? '' : 's'}
            </span>
            <span>·</span>
            <span>
              <strong className="text-ink tabular-nums">
                {new Set(data.slots.map((s) => s.stream_id)).size}
              </strong>{' '}
              stream{new Set(data.slots.map((s) => s.stream_id)).size === 1 ? '' : 's'}
            </span>
            {data.slots.some((s) => s.is_substituting) ? (
              <>
                <span>·</span>
                <span className="text-state-info">
                  {data.slots.filter((s) => s.is_substituting).length} substituting
                </span>
              </>
            ) : null}
          </div>

          <TeacherWeekGrid timetable={data} />

          <RuledRule className="mt-6" />
          <p className="text-caption text-ink-muted mt-4">
            Click any slot to see the class roster. Substitutes are outlined; your
            substitutions appear with a "sub for" indicator.
          </p>
        </>
      )}
    </PageWrapper>
  );
}