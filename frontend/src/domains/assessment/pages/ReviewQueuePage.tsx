import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CheckCircle, WarningCircle, Clock, ArrowClockwise, ChatText,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Select, StampBadge, Skeleton, EmptyState, RuledRule,
  useToast, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCurrentExam, useReviewQueue, useExam, usePublishExam } from '../hooks';
import type { ReviewQueueCell } from '../types';
import { PublishDrawer } from '../components/PublishDrawer';

function statusBadge(status: string) {
  switch (status) {
    case 'submitted': return <StampBadge tone="info">Submitted</StampBadge>;
    case 'reviewed': return <StampBadge tone="success">Reviewed</StampBadge>;
    case 'returned': return <StampBadge tone="danger">Returned</StampBadge>;
    case 'published': return <StampBadge tone="success">Published</StampBadge>;
    default: return <StampBadge tone="neutral">{status}</StampBadge>;
  }
}

export default function ReviewQueuePage() {
  const nav = useNavigate();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const current = useCurrentExam();
  const examId = searchParams.get('exam') ?? current.data?.id;
  const exam = useExam(examId ?? undefined);
  const queue = useReviewQueue(examId ?? undefined);
  const [statusFilter, setStatusFilter] = useState<string>('submitted');
  const [gradeFilter, setGradeFilter] = useState<string>('');
  const [showPublish, setShowPublish] = useState(false);

  const cells = useMemo(() => {
    let list = queue.data ?? [];
    if (statusFilter) list = list.filter((c) => c.status === statusFilter);
    if (gradeFilter) list = list.filter((c) => c.grade_id === gradeFilter);
    return list;
  }, [queue.data, statusFilter, gradeFilter]);

  const grouped = useMemo(() => {
    const m = new Map<string, {
      streamId: string; streamName: string; gradeName: string;
      submitted: number; reviewed: number; returned: number;
      cells: ReviewQueueCell[];
    }>();
    for (const c of cells) {
      const key = c.stream_id;
      const existing = m.get(key) ?? {
        streamId: c.stream_id,
        streamName: c.stream_name,
        gradeName: c.grade_name,
        submitted: 0, reviewed: 0, returned: 0,
        cells: [],
      };
      existing.cells.push(c);
      if (c.status === 'submitted') existing.submitted++;
      else if (c.status === 'reviewed') existing.reviewed++;
      else if (c.status === 'returned') existing.returned++;
      m.set(key, existing);
    }
    return Array.from(m.values());
  }, [cells]);

  const gradeOptions = useMemo(() => {
    const set = new Map<string, string>();
    for (const c of queue.data ?? []) set.set(c.grade_id, c.grade_name);
    return [
      { value: '', label: 'All grades' },
      ...Array.from(set.entries()).map(([id, name]) => ({ value: id, label: name })),
    ];
  }, [queue.data]);

  const submittedCount = (queue.data ?? []).filter((c) => c.status === 'submitted').length;
  const reviewedCount = (queue.data ?? []).filter((c) => c.status === 'reviewed').length;
  const canPublish = exam.data?.status === 'review_in_progress' && submittedCount === 0 && reviewedCount > 0;

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Review"
        subtitle={
          exam.data
            ? `${exam.data.name} · ${submittedCount} awaiting review · ${reviewedCount} reviewed`
            : 'No exam selected'
        }
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Review' },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={() => void queue.refetch()}
              className="text-caption text-ink-muted hover:text-ink inline-flex items-center gap-1"
            >
              <ArrowClockwise size={12} weight="bold" />
              Refresh
            </button>
            {canPublish ? (
              <Button variant="primary" size="md" onClick={() => setShowPublish(true)}>
                Publish exam
              </Button>
            ) : exam.data?.status === 'review_in_progress' && submittedCount > 0 ? (
              <Button variant="secondary" size="md" disabled title={`${submittedCount} still awaiting review`}>
                Publish exam
              </Button>
            ) : null}
          </>
        }
      />

      {submittedCount > 0 ? (
        <div className="rounded-md border border-state-info/40 bg-state-info/5 p-3 mb-4 flex items-start gap-2 text-small">
          <ChatText size={16} weight="bold" className="text-state-info shrink-0 mt-0.5" />
          <span>
            <strong className="font-medium text-ink">{submittedCount} submission{submittedCount === 1 ? '' : 's'}</strong>{' '}
            awaiting your review.
          </span>
        </div>
      ) : null}

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="w-40">
          <Select
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'reviewed', label: 'Reviewed' },
              { value: 'returned', label: 'Returned' },
              { value: 'published', label: 'Published' },
            ]}
          />
        </div>
        <div className="w-40">
          <Select value={gradeFilter} onValueChange={setGradeFilter} options={gradeOptions} />
        </div>
        <span className="text-caption text-ink-muted">
          {cells.length} cell{cells.length === 1 ? '' : 's'}
        </span>
      </div>

      {queue.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : !examId ? (
        <EmptyState title="No exam selected" description="Choose an exam to review." />
      ) : cells.length === 0 ? (
        <EmptyState
          title={
            statusFilter === 'submitted'
              ? 'No submissions awaiting review'
              : 'No entries match your filters'
          }
          description={
            statusFilter === 'submitted'
              ? 'Check back when teachers submit their marks.'
              : 'Try clearing filters.'
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {grouped.map((g) => (
            <section key={g.streamId} className="bg-paper-raised border border-line rounded-md overflow-hidden">
              <header className="px-4 py-2.5 bg-paper-sunk border-b border-line flex items-center justify-between gap-2">
                <div className="text-small font-medium text-ink">
                  {g.gradeName} · {g.streamName}
                </div>
                <div className="text-caption text-ink-muted tabular-nums">
                  {g.submitted > 0 ? `${g.submitted} pending · ` : ''}{g.reviewed} reviewed
                  {g.returned > 0 ? ` · ${g.returned} returned` : ''}
                </div>
              </header>
              <table className="w-full">
                <tbody>
                  {g.cells.map((c) => (
                    <tr
                      key={`${c.stream_id}-${c.subject_id}`}
                      onClick={() =>
                        nav(`/assessment/review/${c.exam_id}/${c.stream_id}/${c.subject_id}`)
                      }
                      className="border-t border-line first:border-t-0 hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: c.subject_color }}
                            aria-hidden
                          />
                          <span className="text-small text-ink">{c.subject_name}</span>
                          <span className="font-mono text-caption text-ink-muted">{c.subject_code}</span>
                        </div>
                        {c.submitted_by_name ? (
                          <div className="text-caption text-ink-muted mt-0.5 pl-4">
                            Submitted by {c.submitted_by_name}
                            {c.submitted_at
                              ? ` · ${new Date(c.submitted_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                              : ''}
                          </div>
                        ) : null}
                        {c.return_reason ? (
                          <div className="text-caption text-state-warn mt-0.5 pl-4">
                            Returned: {c.return_reason}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-caption text-ink-muted tabular-nums text-right">
                        <div>
                          {c.entered_count}/{c.total_students} entered
                        </div>
                        {c.class_mean != null ? (
                          <div>mean {c.class_mean}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {statusBadge(c.status)}
                      </td>
                      <td className="px-4 py-3 text-right w-12">
                        <ArrowRight size={14} className="text-ink-muted" weight="bold" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Approve each submission to enable publishing. Returned submissions notify the marker to correct.
      </p>

      {exam.data ? (
        <PublishDrawer
          open={showPublish}
          onClose={() => setShowPublish(false)}
          examId={exam.data.id}
          examName={exam.data.name}
          submittedCount={submittedCount}
          reviewedCount={reviewedCount}
          onPublished={() => void queue.refetch()}
        />
      ) : null}
    </PageWrapper>
  );
}