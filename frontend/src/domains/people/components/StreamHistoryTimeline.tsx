import { Link } from 'react-router-dom';
import { ArrowsLeftRight, Plus, WarningOctagon } from '@phosphor-icons/react';
import { Skeleton } from '@/foundation/design';
import { useStudentHistory } from '../hooks';
import type { HistoryEntry } from '../types';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

function describe(entry: HistoryEntry): { icon: React.ReactNode; title: string; body?: React.ReactNode } {
  if (entry.kind === 'stream') {
    const isInitial = entry.reason === 'Initial enrolment';
    return {
      icon: isInitial ? <Plus size={14} weight="bold" /> : <ArrowsLeftRight size={14} weight="bold" />,
      title: isInitial ? 'Enrolled' : 'Transferred',
      body: (
        <span>
          {entry.grade_name ? `${entry.grade_name} · ` : ''}
          <Link
            to={`/academic/streams/${entry.stream_id}`}
            className="text-petrol hover:underline"
          >
            {entry.stream_name ?? 'Stream'}
          </Link>
          {entry.reason && !isInitial ? <span className="text-ink-muted"> — {entry.reason}</span> : null}
        </span>
      ),
    };
  }
  const payload = entry.payload ?? {};
  const fromStatus = payload.from_status as string | undefined;
  const toStatus = payload.to_status as string | undefined;
  if (entry.event_type === 'people.student.status_changed' && fromStatus && toStatus) {
    return {
      icon: <WarningOctagon size={14} weight="bold" />,
      title: `Status: ${fromStatus} → ${toStatus}`,
      body: payload.reason ? (
        <span className="text-ink-muted">Reason: {String(payload.reason)}</span>
      ) : undefined,
    };
  }
  return {
    icon: <WarningOctagon size={14} weight="bold" />,
    title: entry.event_type.replace(/^people\.student\./, '').replace(/_/g, ' '),
    body: undefined,
  };
}

export function StreamHistoryTimeline({ studentId }: { studentId: string }) {
  const { data, isLoading } = useStudentHistory(studentId);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  const entries = (data ?? [])
    .slice()
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  if (entries.length === 0) {
    return (
      <p className="text-small text-ink-muted">
        No history yet. Stream and status changes appear here as they occur.
      </p>
    );
  }

  return (
    <ol className="relative flex flex-col gap-3">
      {entries.map((entry, i) => {
        const desc = describe(entry);
        return (
          <li
            key={`${entry.kind}-${entry.occurred_at}-${i}`}
            className="flex gap-3 items-start"
          >
            <div className="mt-0.5 shrink-0 h-6 w-6 rounded-pill bg-paper-sunk flex items-center justify-center text-ink-muted">
              {desc.icon}
            </div>
            <div className="flex-1 min-w-0 pb-3 border-b border-line">
              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                <span className="text-small font-medium text-ink">{desc.title}</span>
                <span className="text-caption text-ink-muted tabular-nums">
                  {formatDate(entry.occurred_at)}
                </span>
              </div>
              {desc.body ? (
                <div className="text-caption text-ink mt-0.5">{desc.body}</div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}