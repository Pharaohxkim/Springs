import { Link } from 'react-router-dom';
import { ArrowsLeftRightIcon, PlusIcon, WarningOctagonIcon } from '@phosphor-icons/react';
import { ErrorState, Skeleton } from '@/foundation/design';
import { useStudentHistory } from '../hooks';
import type { HistoryEntry } from '../types';
import { formatStreamLabel, STATUS_LABELS, STUDENT_STATUSES } from '../constants';

function formatDate(value: string): string {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);

  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function statusLabel(value: string): string {
  const status = STUDENT_STATUSES.find((candidate) => candidate === value);
  return status ? STATUS_LABELS[status] : value.replace(/_/g, ' ');
}

function isDuplicateTransfer(entry: HistoryEntry, entries: HistoryEntry[]): boolean {
  if (entry.kind !== 'audit' || entry.event_type !== 'people.student.transferred') return false;

  const payload = entry.payload ?? {};
  const toStreamId = payload.to_stream_id;
  const effectiveDate = payload.effective_date;
  if (typeof toStreamId !== 'string' || typeof effectiveDate !== 'string') return false;

  return entries.some(
    (candidate) =>
      candidate.kind === 'stream' &&
      candidate.stream_id === toStreamId &&
      candidate.occurred_on === effectiveDate,
  );
}

function describe(entry: HistoryEntry): {
  icon: React.ReactNode;
  title: string;
  body?: React.ReactNode;
} {
  if (entry.kind === 'stream') {
    const isInitial = entry.reason === 'Initial enrolment';
    return {
      icon: isInitial ? (
        <PlusIcon size={14} weight="bold" />
      ) : (
        <ArrowsLeftRightIcon size={14} weight="bold" />
      ),
      title: isInitial ? 'Enrolled' : 'Transferred',
      body: (
        <div className="flex flex-col gap-1">
          <Link to={`/academic/streams/${entry.stream_id}`} className="text-petrol hover:underline">
            {formatStreamLabel(entry.grade_name, entry.stream_name) ?? 'Stream'}
          </Link>
          {entry.reason && !isInitial ? (
            <span className="text-ink-muted">Reason: {entry.reason}</span>
          ) : null}
        </div>
      ),
    };
  }

  const payload = entry.payload ?? {};
  const reason = typeof payload.reason === 'string' ? payload.reason : null;

  if (entry.event_type === 'people.student.status_changed') {
    const fromStatus = typeof payload.from_status === 'string' ? payload.from_status : null;
    const toStatus = typeof payload.to_status === 'string' ? payload.to_status : null;
    return {
      icon: <WarningOctagonIcon size={14} weight="bold" />,
      title: 'Status changed',
      body: (
        <div className="flex flex-col gap-1">
          {fromStatus && toStatus ? (
            <p className="text-small font-medium text-ink">
              {statusLabel(fromStatus)} <span aria-hidden="true">→</span> {statusLabel(toStatus)}
            </p>
          ) : null}
          {reason ? <span className="text-ink-muted">Reason: {reason}</span> : null}
        </div>
      ),
    };
  }

  const knownTitles: Record<string, string> = {
    'people.student.created': 'Student record created',
    'people.student.updated': 'Student details updated',
    'people.student.photo_set': 'Profile photo updated',
  };
  const eventLabel = entry.event_type
    .replace(/^people\.student\./, '')
    .replace(/[._]/g, ' ');
  const fallbackTitle = eventLabel
    ? `${eventLabel[0].toUpperCase()}${eventLabel.slice(1)}`
    : 'Student activity';

  return {
    icon: <WarningOctagonIcon size={14} weight="bold" />,
    title: knownTitles[entry.event_type] ?? fallbackTitle,
    body: reason ? <span className="text-ink-muted">Reason: {reason}</span> : undefined,
  };
}

export function StreamHistoryTimeline({ studentId }: { studentId: string }) {
  const { data, isLoading, error, refetch } = useStudentHistory(studentId);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-20 w-full rounded-md" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Couldn't load student history"
        message={error.message || 'Check your connection and try again.'}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const entries = (data ?? [])
    .filter((entry, _, allEntries) => !isDuplicateTransfer(entry, allEntries))
    .slice()
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  if (entries.length === 0) {
    return (
      <div className="rounded-md border border-line bg-paper-raised px-5 py-8 text-center">
        <p className="text-small font-medium text-ink">No history yet</p>
        <p className="mt-1 text-caption text-ink-muted">
          Stream and status changes will appear here as they occur.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Student activity history">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-h4 text-ink">Student activity</h2>
        <span className="rounded-pill bg-paper-sunk px-2.5 py-1 text-caption font-medium text-ink-muted">
          {String(entries.length)} {entries.length === 1 ? 'event' : 'events'}
        </span>
      </div>
      <ol className="relative flex flex-col gap-3 before:absolute before:bottom-4 before:left-[11px] before:top-4 before:w-px before:bg-line">
        {entries.map((entry, i) => {
          const desc = describe(entry);
          const dateValue = entry.kind === 'stream' ? entry.occurred_on : entry.occurred_at;
          return (
            <li
              key={`${entry.kind}-${entry.occurred_at}-${String(i)}`}
              className="relative flex items-start gap-3"
            >
              <div className="relative z-10 mt-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-ink-muted ring-4 ring-paper">
                {desc.icon}
              </div>
              <article className="min-w-0 flex-1 rounded-md border border-line bg-paper-raised p-3 shadow-elev1 sm:p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 className="text-small font-semibold text-ink">{desc.title}</h3>
                  <time dateTime={dateValue} className="text-caption text-ink-muted tabular-nums">
                    {formatDate(dateValue)}
                  </time>
                </div>
                {desc.body ? <div className="mt-2 text-caption text-ink">{desc.body}</div> : null}
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
