import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowSquareOut, CaretLeft, CaretRight,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Skeleton, EmptyState, Separator, RuledRule,
} from '@/foundation/design';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useTeacherTimetable } from '../../hooks';
import { TeacherWeekGrid } from '../../components/timetable/TeacherWeekGrid';
import { WorkloadPill } from '../../components/allocation/WorkloadPill';

function mondayOfWeek(offset: number): string {
  const d = new Date();
  const dow = d.getDay() === 0 ? 7 : d.getDay();
  d.setDate(d.getDate() - (dow - 1) + offset * 7);
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function TeacherTimetableViewPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStart = mondayOfWeek(weekOffset);
  const { data, isLoading, error } = useTeacherTimetable(id, weekStart);

  if (isLoading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (error || !data) {
    return (
      <PageWrapper size="full">
        <EmptyState
          title="Teacher not found"
          action={<Button variant="secondary" onClick={() => nav('/teaching/timetable')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const weekLabel = `${new Date(data.week_start).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} – ${new Date(data.week_end).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`;
  const totalPeriods = data.slots.filter((s) => !s.is_substituting).length;
  const substitutingCount = data.slots.filter((s) => s.is_substituting).length;
  const substitutedCount = data.slots.filter((s) => s.is_substituted).length;

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.teacher.full_name}
        subtitle={`${data.teacher.position} · ${weekLabel}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable', to: '/teaching/timetable' },
          { label: data.teacher.full_name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="md" onClick={() => nav('/teaching/timetable')}>
              <ArrowLeft size={14} weight="bold" />
              Back
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setWeekOffset((o) => o - 1)}>
              <CaretLeft size={14} weight="bold" />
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
              <CaretRight size={14} weight="bold" />
            </Button>
          </div>
        }
      />

      <DetailLayout
        main={
          data.slots.length === 0 ? (
            <EmptyState
              title="No classes this week"
              description="This teacher has no scheduled periods during the selected week."
            />
          ) : (
            <TeacherWeekGrid timetable={data} />
          )
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Week summary
              </div>
              <dl className="flex flex-col gap-2.5 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Own periods</dt>
                  <dd className="tabular-nums text-ink">{totalPeriods}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Substituting</dt>
                  <dd className="tabular-nums text-ink">
                    {substitutingCount > 0 ? (
                      <span className="text-state-info">{substitutingCount}</span>
                    ) : '0'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Being substituted</dt>
                  <dd className="tabular-nums text-ink">
                    {substitutedCount > 0 ? (
                      <span className="text-state-warn">{substitutedCount}</span>
                    ) : '0'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Total load</dt>
                  <dd><WorkloadPill periods={totalPeriods + substitutingCount} /></dd>
                </div>
              </dl>
              <Separator className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Employee #</div>
                <div className="font-mono text-ink mt-0.5">{data.teacher.employee_number}</div>
              </div>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                <li>
                  <Link
                    to={`/teaching/allocations/teacher/${data.teacher.profile_id}`}
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    Allocations
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
                <li>
                  <Link
                    to={`/people/staff/${data.teacher.profile_id}`}
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    Staff record
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
              </ul>
            </section>

            <RuledRule />
          </>
        }
      />
    </PageWrapper>
  );
}