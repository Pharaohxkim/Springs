import { Link } from 'react-router-dom';
import { ArrowRight, ChatText, CheckCircle } from '@phosphor-icons/react';
import { Skeleton, StampBadge } from '@/foundation/design';
import { useCurrentExam, useReviewQueue } from '../../hooks';

export function AssessmentReviewHomeSection() {
  const current = useCurrentExam();
  const queue = useReviewQueue(current.data?.id);

  const list = queue.data ?? [];
  const submitted = list.filter((c) => c.status === 'submitted');
  const reviewed = list.filter((c) => c.status === 'reviewed');
  const returned = list.filter((c) => c.status === 'returned');

  if (current.isLoading || queue.isLoading) {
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
          <h2 className="text-h3 font-display text-ink">Assessment review</h2>
          <p className="text-caption text-ink-muted mt-0.5">{current.data?.name}</p>
        </div>
        <Link
          to="/assessment/review"
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Open queue
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <ChatText size={12} className="text-state-info" />
            <span className="text-caption text-ink-muted">Awaiting</span>
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{submitted.length}</div>
        </div>
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <CheckCircle size={12} className="text-state-ok" />
            <span className="text-caption text-ink-muted">Reviewed</span>
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{reviewed.length}</div>
        </div>
        <div className="rounded-md border border-line bg-paper p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="inline-block h-2 w-2 rounded-full bg-state-danger" />
            <span className="text-caption text-ink-muted">Returned</span>
          </div>
          <div className="text-h3 font-display tabular-nums text-ink">{returned.length}</div>
        </div>
      </div>

      {submitted.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {submitted.slice(0, 3).map((c) => (
            <li key={`${c.stream_id}-${c.subject_id}`}>
              <Link
                to={`/assessment/review/${c.exam_id}/${c.stream_id}/${c.subject_id}`}
                className="flex items-center gap-2 rounded-md border border-line bg-paper p-2 hover:bg-paper-sunk transition-colors duration-fast"
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: c.subject_color }}
                  aria-hidden
                />
                <div className="flex-1 min-w-0">
                  <div className="text-caption font-medium text-ink truncate">{c.subject_name}</div>
                  <div className="text-caption text-ink-muted truncate">
                    {c.grade_name} · {c.stream_name}
                  </div>
                </div>
                <StampBadge tone="info">review</StampBadge>
              </Link>
            </li>
          ))}
          {submitted.length > 3 ? (
            <li className="text-caption text-ink-muted pt-1">
              +{submitted.length - 3} more awaiting review
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="text-caption text-ink-muted">
          {list.length > 0 ? 'All submissions reviewed. Ready to publish.' : 'Nothing to review.'}
        </p>
      )}
    </div>
  );
}