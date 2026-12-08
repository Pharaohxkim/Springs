import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarBlank, UsersThree, CheckCircle, ChartBar,
  ShieldCheck, FileText, Power,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Separator, RuledRule, Skeleton, EmptyState, useToast, cn,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useExam, useDeactivateExam, useReactivateExam } from '../hooks';
import { ExamStatusBadge, ExamTypeBadge } from '../components/ExamBadges';
import { ExamTimelineTab } from './exam-tabs/ExamTimelineTab';
import { ExamAllocationsTab } from './exam-tabs/ExamAllocationsTab';
import { ExamReadinessTab } from './exam-tabs/ExamReadinessTab';
import { WarningCircle } from '@phosphor-icons/react';

type Tab = 'overview' | 'timeline' | 'allocations' | 'readiness' | 'versions' | 'report-cards';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'allocations', label: 'Allocations' },
  { id: 'readiness', label: 'Readiness' },
  { id: 'versions', label: 'Versions' },
  { id: 'report-cards', label: 'Report cards' },
];

export default function ExamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useExam(id);
  const deactivate = useDeactivateExam();
  const reactivate = useReactivateExam();

  const tab = (searchParams.get('tab') as Tab | null) ?? 'overview';

  const setTab = (t: Tab) => {
    setSearchParams({ tab: t });
  };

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
          title="Exam not found"
          action={<Button variant="secondary" onClick={() => nav('/assessment/exams')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.name}
        subtitle={`${data.year.name} · ${data.term.name} · Sequence ${data.sequence}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Exams', to: '/assessment/exams' },
          { label: data.name },
        ]}
        actions={
          <>
            <Button variant="ghost" size="md" onClick={() => nav('/assessment/exams')}>
              <ArrowLeft size={14} weight="bold" />
              Back
            </Button>
            <Can permission="assessment.exam.deactivate">
              {data.is_active ? (
                <Button
                  variant="destructive-ghost"
                  size="md"
                  onClick={() => {
                    const reason = window.prompt('Deactivate this exam? Reason (≥10 chars).');
                    if (reason && reason.trim().length >= 10) {
                      deactivate.mutate(
                        { id: data.id, reason: reason.trim() },
                        {
                          onSuccess: () => { toast.success('Exam deactivated'); void refetch(); },
                          onError: (err) => toast.error('Failed', err.message),
                        },
                      );
                    }
                  }}
                >
                  <Power size={14} weight="bold" />
                  Deactivate
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    const reason = window.prompt('Reactivate? Reason (≥10 chars).');
                    if (reason && reason.trim().length >= 10) {
                      reactivate.mutate(
                        { id: data.id, reason: reason.trim() },
                        { onSuccess: () => { toast.success('Reactivated'); void refetch(); } },
                      );
                    }
                  }}
                >
                  <Power size={14} weight="bold" />
                  Reactivate
                </Button>
              )}
            </Can>
          </>
        }
      />

      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <ExamTypeBadge type={data.exam_type} />
        <ExamStatusBadge status={data.status} />
        {!data.is_active ? (
          <span className="text-caption text-state-danger italic">
            Deactivated: {data.deactivation_reason}
          </span>
        ) : null}
        {data.current_version ? (
          <span className="text-caption text-ink-muted">
            Published v{data.current_version.version_number} on{' '}
            {new Date(data.current_version.published_at).toLocaleDateString('en-GB')}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1 border-b border-line mb-6 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'px-4 py-2 text-small font-medium transition-colors duration-fast press whitespace-nowrap',
              tab === t.id
                ? 'text-ink border-b-2 border-petrol -mb-px'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <StatCard label="Streams" value={data.streams_count} icon={UsersThree} tone="neutral" />
            <StatCard
              label="Markers assigned"
              value={`${data.markers_assigned_count} / ${data.streams_count}`}
              icon={CheckCircle}
              tone={data.markers_assigned_count === data.streams_count && data.streams_count > 0 ? 'success' : 'warn'}
            />
            <StatCard label="Versions" value={data.versions_count} icon={FileText} tone={data.versions_count > 0 ? 'success' : 'neutral'} />
            <StatCard
              label="Status"
              value={data.status.replace('_', ' ')}
              icon={ShieldCheck}
              tone={data.status === 'published' ? 'success' : 'neutral'}
            />
          </div>

          {data.entry_open_at ? (
            <>
              <Separator className="my-6" />
              <section>
                <h2 className="text-h4 font-display text-ink mb-3">Timeline</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-small">
                  <TimelineRow label="Entry opens" value={data.entry_open_at} icon={CalendarBlank} />
                  <TimelineRow label="Entry closes" value={data.entry_close_at} icon={CalendarBlank} />
                  <TimelineRow label="Review opens" value={data.review_open_at} icon={ChartBar} />
                  <TimelineRow label="Review closes" value={data.review_close_at} icon={ChartBar} />
                </dl>
              </section>
            </>
          ) : null}
        </>
      ) : tab === 'timeline' ? (
        <ExamTimelineTab examId={data.id} exam={data} onRefetch={() => void refetch()} />
      ) : tab === 'allocations' ? (
        <ExamAllocationsTab examId={data.id} exam={data} onRefetch={() => void refetch()} />
      ) : tab === 'readiness' ? (
        <ExamReadinessTab examId={data.id} exam={data} />
      ) : (
        <div className="rounded-md border border-line bg-paper-sunk/50 p-8 text-center">
          <WarningCircle size={32} className="text-ink-muted mx-auto mb-2" />
          <h3 className="text-h4 font-display text-ink mb-1">
            {TABS.find((t) => t.id === tab)?.label}
          </h3>
          <p className="text-small text-ink-muted">
            Ships in a later part of Domain 4.
          </p>
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Part 4.2 · Timeline, allocations, and readiness are live. Mark entry ships in 4.3.
      </p>
    </PageWrapper>
  );
}

function StatCard({
  label, value, icon: Icon, tone,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ size?: number; weight?: 'bold' | 'fill' | 'duotone'; className?: string }>;
  tone: 'neutral' | 'success' | 'warn' | 'danger';
}) {
  const toneClass =
    tone === 'success' ? 'text-state-ok' :
    tone === 'warn' ? 'text-state-warn' :
    tone === 'danger' ? 'text-state-danger' :
    'text-ink';
  return (
    <div className="bg-paper-raised border border-line rounded-md p-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
          {label}
        </span>
        <Icon size={14} className="text-ink-muted" />
      </div>
      <div className={cn('text-h2 font-display tabular-nums', toneClass)}>{value}</div>
    </div>
  );
}

function TimelineRow({
  label, value, icon: Icon,
}: {
  label: string;
  value: string | null;
  icon: React.ComponentType<{ size?: number; weight?: 'bold' | 'fill' | 'duotone'; className?: string }>;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon size={14} className="text-ink-muted shrink-0 mt-0.5" />
      <div>
        <dt className="text-caption text-ink-muted">{label}</dt>
        <dd className="text-ink mt-0.5 tabular-nums">
          {value ? new Date(value).toLocaleString('en-GB', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
          }) : '—'}
        </dd>
      </div>
    </div>
  );
}