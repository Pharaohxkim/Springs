import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarBlank, Info,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, RuledRule,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCan } from '@/foundation/permissions';
import { useMyScope } from '@/foundation/session';
import { useStreamTimetable, useStreamTimetableHistory } from '../../hooks';
import { TimetableGrid } from '../../components/timetable/TimetableGrid';
import type { PublishedTimetableSlot, TimetableSlotItem } from '../../types';

function toGridSlots(slots: PublishedTimetableSlot[]): TimetableSlotItem[] {
  return slots.map((s) => ({
    id: s.slot_id,
    day_of_week: s.day_of_week,
    period_index: s.period_index,
    allocation_id: s.slot_id,
    subject_id: s.subject_id,
    subject_name: s.subject_name,
    subject_code: s.subject_code,
    subject_color: s.subject_color,
    teacher_profile_id: s.teacher_profile_id,
    teacher_name: s.substitute
      ? `${s.teacher_name} (sub: ${s.substitute.name.split(' ')[0]})`
      : s.teacher_name,
    room_id: null,
    room_name: s.room_name,
  }));
}

export default function StreamTimetableViewPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { data, isLoading, error } = useStreamTimetable(id);
  const { scope, isLoading: scopeLoading } = useMyScope();
  const { allowed: canReadWorkload, loading: workloadLoading } = useCan('teaching.workload.read');
  const { allowed: canReadAllWorkloads, loading: workloadAllLoading } = useCan(
    'teaching.workload.read_all',
  );
  const isSelfRole = scope?.role_labels.some((role) => {
    const label = role.toLowerCase();
    return label.includes('guardian') || label.includes('student');
  }) ?? false;
  const canReadHistory = !scopeLoading
    && !workloadLoading
    && !workloadAllLoading
    && scope !== null
    && (!isSelfRole || canReadWorkload || canReadAllWorkloads);
  const history = useStreamTimetableHistory(canReadHistory ? id : undefined);

  const gridSlots = useMemo(() => (data ? toGridSlots(data.slots) : []), [data]);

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
          title="Not authorized or stream not found"
          action={<Button variant="secondary" onClick={() => nav('/teaching/timetable')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const hasPublished = data.version != null;

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.stream.name}
        subtitle={`${data.stream.grade_name} · ${data.stream.year_name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable', to: '/teaching/timetable' },
          { label: data.stream.name },
        ]}
        actions={
          <Button variant="ghost" size="md" onClick={() => nav(-1)}>
            <ArrowLeft size={14} weight="bold" />
            Back
          </Button>
        }
      />

      {!hasPublished ? (
        <EmptyState
          title="Timetable not yet published"
          description="The schedule for this stream will appear here once the administrator publishes it."
          action={
            <CalendarBlank size={48} className="text-ink-faint mx-auto" />
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <StampBadge tone="success">
              Published v{data.version!.version_number}
            </StampBadge>
            <span className="text-caption text-ink-muted">
              as of {new Date(data.version!.published_at).toLocaleDateString('en-GB')}
            </span>
            {data.version!.notes ? (
              <span className="text-caption text-ink-muted italic">
                — {data.version!.notes}
              </span>
            ) : null}
          </div>

          {data.template ? (
            <TimetableGrid
              periods={data.template.periods}
              slots={gridSlots}
              editable={false}
            />
          ) : (
            <div className="bg-paper-raised border border-line rounded-md p-6 text-center text-small text-ink-muted">
              No template configured for this stream.
            </div>
          )}

          <div className="mt-4 rounded-md bg-paper-sunk/50 border border-line p-3 text-caption text-ink-muted flex items-start gap-2">
            <Info size={14} weight="bold" className="shrink-0 mt-0.5" />
            <span>
              Substitute teachers are shown on the day they cover. The published base
              schedule is preserved; changes require a new publication.
            </span>
          </div>

          {history.data && history.data.length > 1 ? (
            <>
              <RuledRule className="mt-8" />
              <details className="mt-4">
                <summary className="cursor-pointer text-small text-ink-muted hover:text-ink">
                  Version history ({history.data.length})
                </summary>
                <ul className="mt-3 flex flex-col gap-1">
                  {history.data.map((v) => (
                    <li key={v.id} className="flex items-center justify-between text-caption">
                      <span className="text-ink">
                        v{v.version_number}
                        {v.notes ? <span className="text-ink-muted"> — {v.notes}</span> : null}
                      </span>
                      <span className="text-ink-muted tabular-nums">
                        {new Date(v.published_at).toLocaleDateString('en-GB')} · {v.slot_count} slots
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          ) : null}
        </>
      )}
    </PageWrapper>
  );
}