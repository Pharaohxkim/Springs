import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle, WarningCircle, ArrowClockwise,
  SealCheck, ChatText, X,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, Separator,
  RuledRule, useToast, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import {
  useReviewDetail, useApproveSubject, useReturnSubject, useWaiveSubject,
} from '../hooks';
import type { ReviewDetail } from '../types';

export default function ReviewDetailPage() {
  const { examId, streamId, subjectId } = useParams<{
    examId: string;
    streamId: string;
    subjectId: string;
  }>();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useReviewDetail(examId, streamId, subjectId);
  const approve = useApproveSubject();
  const returnSubject = useReturnSubject();
  const waive = useWaiveSubject();

  const [returnOpen, setReturnOpen] = useState(false);
  const [waiveOpen, setWaiveOpen] = useState(false);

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
          title="Review not accessible"
          description={error?.message ?? 'You may not have access to this review.'}
          action={<Button variant="secondary" onClick={() => nav('/assessment/review')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const canAct = data.status.status === 'submitted';

  const handleApprove = () => {
    approve.mutate(
      { examId: examId!, streamId: streamId!, subjectId: subjectId! },
      {
        onSuccess: () => {
          toast.success('Approved', `${data.stream.name} · ${data.subject.name}`);
          void refetch();
        },
        onError: (err) => toast.error('Could not approve', err.message),
      },
    );
  };

  const handleReturn = (reason: string) => {
    returnSubject.mutate(
      { examId: examId!, streamId: streamId!, subjectId: subjectId!, reason },
      {
        onSuccess: () => {
          toast.success('Returned for correction');
          setReturnOpen(false);
          void refetch();
        },
        onError: (err) => toast.error('Could not return', err.message),
      },
    );
  };

  const handleWaive = (reason: string) => {
    waive.mutate(
      { examId: examId!, streamId: streamId!, subjectId: subjectId!, reason },
      {
        onSuccess: () => {
          toast.success('Waived');
          setWaiveOpen(false);
          void refetch();
        },
        onError: (err) => toast.error('Could not waive', err.message),
      },
    );
  };

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.subject.name}
        subtitle={`${data.stream.grade_name} · ${data.stream.name} · ${data.exam.name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Review', to: '/assessment/review' },
          { label: data.subject.name },
        ]}
        actions={
          <Button variant="ghost" size="sm" onClick={() => nav('/assessment/review')}>
            <ArrowLeft size={14} weight="bold" />
            Back
          </Button>
        }
      />

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <span
          className="inline-block h-3 w-3 rounded-sm"
          style={{ backgroundColor: data.subject.color }}
          aria-hidden
        />
        <StatusBadge status={data.status.status} />
        {data.status.submitted_by_name ? (
          <span className="text-caption text-ink-muted">
            Submitted by {data.status.submitted_by_name}
          </span>
        ) : null}
        {data.status.reviewed_by_name ? (
          <span className="text-caption text-ink-muted">
            Reviewed by {data.status.reviewed_by_name}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => void refetch()}
          className="ml-auto text-caption text-ink-muted hover:text-ink inline-flex items-center gap-1"
        >
          <ArrowClockwise size={12} weight="bold" />
          Refresh
        </button>
      </div>

      {data.status.return_reason ? (
        <div className="rounded-md border border-state-warn/40 bg-state-warn/5 p-3 mb-4 flex items-start gap-2 text-small">
          <WarningCircle size={16} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-ink">Currently returned</div>
            <p className="text-caption text-ink-muted mt-1">{data.status.return_reason}</p>
          </div>
        </div>
      ) : null}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label="Students" value={data.stats.total} />
        <StatCard
          label="Entered"
          value={data.stats.entered}
          tone={data.stats.missing === 0 ? 'success' : 'warn'}
        />
        <StatCard label="Absent" value={data.stats.absent} />
        <StatCard
          label="Mean"
          value={data.stats.mean ?? '—'}
          tone="neutral"
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
        <StatCard label="High" value={data.stats.high ?? '—'} />
        <StatCard label="Low" value={data.stats.low ?? '—'} />
        <StatCard label="Missing" value={data.stats.missing} tone={data.stats.missing > 0 ? 'danger' : 'neutral'} />
      </div>

      {Object.keys(data.stats.distribution).length > 0 ? (
        <div className="bg-paper-raised border border-line rounded-md p-4 mb-6">
          <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
            Grade distribution
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(data.stats.distribution)
              .sort(([, a], [, b]) => (b as number) - (a as number))
              .map(([grade, count]) => (
                <span key={grade} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-paper-sunk/50 px-2 py-1 text-caption">
                  <span className="font-medium text-ink">{grade}</span>
                  <span className="text-ink-muted tabular-nums">{count as number}</span>
                </span>
              ))}
          </div>
        </div>
      ) : null}

      {/* Roster */}
      <div className="bg-paper-raised border border-line rounded-md overflow-hidden mb-6">
        <table className="w-full text-small">
          <thead className="bg-paper-sunk">
            <tr>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">#</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">Name</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-24">Mark</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">Grd</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-20">Rank</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-20">Dev</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">Comment</th>
            </tr>
          </thead>
          <tbody>
            {data.roster.map((r, idx) => (
              <tr
                key={r.student_id}
                className={cn(
                  'border-t border-line',
                  r.is_absent && 'bg-paper-sunk/30',
                )}
              >
                <td className="px-3 py-2 text-caption tabular-nums text-ink-muted">{idx + 1}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-ink">{r.full_name}</span>
                    {r.is_absent ? <StampBadge tone="danger">absent</StampBadge> : null}
                  </div>
                  <div className="text-caption text-ink-muted font-mono">{r.admission_number}</div>
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-ink">
                  {r.is_absent ? '—' : r.total_marks ?? '—'}
                </td>
                <td className="px-3 py-2 text-right text-ink">{r.grade ?? '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums text-ink-muted text-caption">
                  {r.rank != null ? `${r.rank}/${data.stats.entered}` : '—'}
                </td>
                <td className={cn(
                  'px-3 py-2 text-right tabular-nums text-caption',
                  r.deviation != null && r.deviation > 0 ? 'text-state-ok'
                  : r.deviation != null && r.deviation < 0 ? 'text-state-danger'
                  : 'text-ink-muted',
                )}>
                  {r.deviation != null && r.deviation !== 0
                    ? (r.deviation > 0 ? `+${r.deviation}` : String(r.deviation))
                    : '—'}
                </td>
                <td className="px-3 py-2 text-caption text-ink-muted max-w-md truncate">
                  {r.subject_comment ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      {canAct ? (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <Button
            variant="primary"
            size="md"
            loading={approve.isPending}
            onClick={handleApprove}
          >
            <CheckCircle size={14} weight="bold" />
            Approve
          </Button>
          <Button variant="secondary" size="md" onClick={() => setReturnOpen(true)}>
            <X size={14} weight="bold" />
            Return for correction
          </Button>
          <Button variant="ghost" size="md" onClick={() => setWaiveOpen(true)}>
            <SealCheck size={14} weight="bold" />
            Waive review
          </Button>
        </div>
      ) : (
        <div className="rounded-md border border-line bg-paper-sunk/50 p-3 mb-6 text-small text-ink-muted">
          {data.status.status === 'submitted' ? '' :
            data.status.status === 'reviewed' ? 'This submission has been reviewed and is ready for publish.' :
            data.status.status === 'returned' ? 'Returned to marker. Awaiting resubmission.' :
            data.status.status === 'published' ? 'Published as part of the exam version.' :
            'No action available for this status.'}
        </div>
      )}

      {/* History */}
      <section className="bg-paper-raised border border-line rounded-md p-5 mb-6">
        <h2 className="text-h4 font-display text-ink mb-3">Review history</h2>
        {data.review_history.length === 0 ? (
          <p className="text-small text-ink-muted">No history yet.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {data.review_history.map((h, i) => (
              <li key={i} className="flex items-start gap-3 py-2 border-t border-line first:border-t-0">
                <span className="text-caption text-ink-muted tabular-nums shrink-0 w-32">
                  {new Date(h.created_at).toLocaleString('en-GB', {
                    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                  })}
                </span>
                <span className="text-small text-ink flex-1">
                  <span className="font-medium capitalize">{h.action}</span>
                  {h.actor_name ? <span className="text-ink-muted"> by {h.actor_name}</span> : null}
                  {h.reason ? (
                    <span className="block text-caption text-ink-muted mt-0.5">{h.reason}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <RuledRule />
      <p className="text-caption text-ink-muted mt-4">
        <Link to={`/assessment/entry/${data.exam.id}/${data.stream.id}/${data.subject.id}`} className="underline">
          Open the entry page
        </Link>{' '}
        to see the grid as the marker would.
      </p>

      {returnOpen ? (
        <ReturnDialog
          subjectName={data.subject.name}
          streamName={data.stream.name}
          onCancel={() => setReturnOpen(false)}
          onConfirm={handleReturn}
          submitting={returnSubject.isPending}
        />
      ) : null}

      {waiveOpen ? (
        <WaiveDialog
          subjectName={data.subject.name}
          streamName={data.stream.name}
          onCancel={() => setWaiveOpen(false)}
          onConfirm={handleWaive}
          submitting={waive.isPending}
        />
      ) : null}
    </PageWrapper>
  );
}

function StatCard({
  label, value, tone = 'neutral',
}: {
  label: string;
  value: string | number;
  tone?: 'neutral' | 'success' | 'warn' | 'danger';
}) {
  const toneCls =
    tone === 'success' ? 'text-state-ok' :
    tone === 'warn' ? 'text-state-warn' :
    tone === 'danger' ? 'text-state-danger' :
    'text-ink';
  return (
    <div className="bg-paper-raised border border-line rounded-md p-3">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
        {label}
      </div>
      <div className={cn('text-h3 font-display tabular-nums', toneCls)}>{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'submitted': return <StampBadge tone="info">Submitted</StampBadge>;
    case 'reviewed': return <StampBadge tone="success">Reviewed</StampBadge>;
    case 'returned': return <StampBadge tone="danger">Returned</StampBadge>;
    case 'published': return <StampBadge tone="success">Published</StampBadge>;
    default: return <StampBadge tone="neutral">{status}</StampBadge>;
  }
}

function ReturnDialog({
  subjectName, streamName, onCancel, onConfirm, submitting,
}: {
  subjectName: string;
  streamName: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
  submitting: boolean;
}) {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 10;
  return (
    <div className="fixed inset-0 bg-ink/40 z-40 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-paper-raised rounded-lg border border-line max-w-md w-full p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-h4 font-display text-ink mb-2">Return for correction</h3>
        <p className="text-caption text-ink-muted mb-3">{streamName} · {subjectName}</p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="Describe the issue (≥ 10 chars)"
          className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="secondary" size="md" onClick={onCancel}>Cancel</Button>
          <Button
            variant="primary"
            size="md"
            disabled={!valid}
            loading={submitting}
            onClick={() => onConfirm(reason.trim())}
          >
            Return
          </Button>
        </div>
      </div>
    </div>
  );
}

function WaiveDialog({
  subjectName, streamName, onCancel, onConfirm, submitting,
}: {
  subjectName: string;
  streamName: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
  submitting: boolean;
}) {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 20;
  return (
    <div className="fixed inset-0 bg-ink/40 z-40 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-paper-raised rounded-lg border border-line max-w-md w-full p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-h4 font-display text-ink mb-2">Waive review</h3>
        <p className="text-caption text-ink-muted mb-1">{streamName} · {subjectName}</p>
        <p className="text-caption text-ink-muted mb-3">
          Approves without detailed review. Use only when time-critical. Logged to audit.
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="Reason (≥ 20 chars)"
          className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="secondary" size="md" onClick={onCancel}>Cancel</Button>
          <Button
            variant="primary"
            size="md"
            disabled={!valid}
            loading={submitting}
            onClick={() => onConfirm(reason.trim())}
          >
            Waive
          </Button>
        </div>
      </div>
    </div>
  );
}