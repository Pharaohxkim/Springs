import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardText, WarningCircle, CheckCircle } from '@phosphor-icons/react';
import { StampBadge, Skeleton } from '@/foundation/design';
import { useCurrentExam, useEntryDashboard } from '../../hooks';

export function AssessmentEntriesHomeSection() {
  const current = useCurrentExam();
  const entries = useEntryDashboard(current.data?.id);

  const list = entries.data ?? [];
  const needsAttention = list.filter((e) => e.can_edit || e.status === 'returned');
  const submitted = list.filter((e) => e.status === 'submitted' || e.status === 'reviewed');

  if (current.isLoading || entries.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (list.length === 0) return null;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-h3 font-display text-ink">Assessment</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {current.data?.name}
          </p>
        </div>
        <Link
          to="/assessment/entry"
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Open entry
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <WarningCircle size={14} weight="fill" className="text-state-warn" />
            <span className="text-caption text-ink-muted">Needs attention</span>
          </div>
          <div className="text-h2 font-display tabular-nums text-ink">{needsAttention.length}</div>
        </div>
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <CheckCircle size={14} weight="fill" className="text-state-ok" />
            <span className="text-caption text-ink-muted">Submitted</span>
          </div>
          <div className="text-h2 font-display tabular-nums text-ink">{submitted.length}</div>
        </div>
      </div>

      {needsAttention.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {needsAttention.slice(0, 3).map((e) => (
            <li key={e.subject_id}>
              <Link
                to={`/assessment/entry/${e.exam_id}/${e.stream_id}/${e.subject_id}`}
                className="flex items-center gap-2 rounded-md border border-line bg-paper p-2 hover:bg-paper-sunk transition-colors duration-fast"
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: e.subject_color }}
                  aria-hidden
                />
                <div className="flex-1 min-w-0">
                  <div className="text-caption font-medium text-ink truncate">
                    {e.subject_name}
                  </div>
                  <div className="text-caption text-ink-muted truncate">
                    {e.grade_name} · {e.stream_name}
                  </div>
                </div>
                {e.status === 'returned' ? (
                  <StampBadge tone="danger">returned</StampBadge>
                ) : e.status === 'in_progress' ? (
                  <StampBadge tone="warning">in progress</StampBadge>
                ) : (
                  <StampBadge tone="draft">start</StampBadge>
                )}
              </Link>
            </li>
          ))}
          {needsAttention.length > 3 ? (
            <li className="text-caption text-ink-muted pt-1">
              +{needsAttention.length - 3} more
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="text-caption text-ink-muted">
          All your entries are submitted. Waiting on review.
        </p>
      )}
    </div>
  );
}