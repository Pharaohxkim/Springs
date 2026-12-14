import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarBlank, CaretRight, CheckCircle, WarningCircle, DownloadSimple,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, RuledRule, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import {
  useSnapshotReadiness, useSnapshots, useSnapshotVersion, useTerm,
} from '../hooks';
import { PublishSnapshotDrawer } from '../components/PublishSnapshotDrawer';
import { formatDate } from '../constants';

export default function SnapshotListPage() {
  const { termId } = useParams<{ termId: string }>();
  const nav = useNavigate();
  const term = useTerm(termId);
  const readiness = useSnapshotReadiness(termId);
  const snapshots = useSnapshots(termId);
  const [publishOpen, setPublishOpen] = useState(false);
  const [expandedVersion, setExpandedVersion] = useState<number | null>(
    snapshots.data?.[0]?.version_number ?? null,
  );

  const versions = snapshots.data ?? [];
  const hasSnapshots = versions.length > 0;

  return (
    <PageWrapper size="full">
      <PageHeader
        title={term.data ? `Snapshots — ${term.data.name}` : 'Snapshots'}
        subtitle={
          term.data
            ? `${formatDate(term.data.start_date)} – ${formatDate(term.data.end_date)}`
            : undefined
        }
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Attendance', to: '/attendance' },
          { label: 'Snapshots' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => nav('/attendance')}>
              <ArrowLeft size={14} weight="bold" />
              Back
            </Button>
            <Button variant="primary" size="md" onClick={() => setPublishOpen(true)}>
              <CalendarBlank size={14} weight="bold" />
              Publish snapshot
            </Button>
          </div>
        }
      />

      {readiness.isLoading ? (
        <Skeleton className="h-20 w-full rounded-md mb-4" />
      ) : readiness.data ? (
        <div className="bg-paper-raised border border-line rounded-md p-4 mb-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-small font-medium text-ink">Readiness</div>
            {readiness.data.all_submitted ? (
              <StampBadge tone="success">All submitted</StampBadge>
            ) : readiness.data.total_registers === 0 ? (
              <StampBadge tone="draft">No registers</StampBadge>
            ) : (
              <StampBadge tone="warning">
                {readiness.data.total_registers - readiness.data.submitted_registers} pending
              </StampBadge>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-small">
            <div>
              <div className="text-caption text-ink-muted">Total registers</div>
              <div className="text-small text-ink tabular-nums font-medium">
                {readiness.data.total_registers}
              </div>
            </div>
            <div>
              <div className="text-caption text-ink-muted">Submitted</div>
              <div className="text-small text-state-ok tabular-nums font-medium">
                {readiness.data.submitted_registers}
              </div>
            </div>
            <div>
              <div className="text-caption text-ink-muted">In progress</div>
              <div className="text-small text-state-warn tabular-nums font-medium">
                {readiness.data.in_progress_registers}
              </div>
            </div>
            <div>
              <div className="text-caption text-ink-muted">Reopened</div>
              <div className="text-small text-state-info tabular-nums font-medium">
                {readiness.data.reopened_registers}
              </div>
            </div>
          </div>
          {!readiness.data.all_submitted && readiness.data.total_registers > 0 ? (
            <p className="text-caption text-ink-muted mt-3 flex items-start gap-1.5">
              <WarningCircle size={11} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
              Only submitted registers are included in the snapshot. Publish now or wait
              until all registers are submitted.
            </p>
          ) : null}
        </div>
      ) : null}

      {snapshots.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : !hasSnapshots ? (
        <EmptyState
          title="No snapshots yet"
          description={
            readiness.data?.total_registers === 0
              ? 'Registers must exist before snapshots can be published.'
              : 'Click "Publish snapshot" to create the first version.'
          }
          action={
            readiness.data?.submitted_registers && readiness.data.submitted_registers > 0 ? (
              <Button variant="primary" size="md" onClick={() => setPublishOpen(true)}>
                Publish now
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {versions.map((v) => (
            <section
              key={v.version_number}
              className="bg-paper-raised border border-line rounded-md overflow-hidden"
            >
              <button
                type="button"
                onClick={() =>
                  setExpandedVersion(
                    expandedVersion === v.version_number ? null : v.version_number,
                  )
                }
                className="w-full flex items-center justify-between gap-2 px-4 py-3 hover:bg-paper-sunk/40 transition-colors duration-fast"
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <CaretRight
                    size={14}
                    weight="bold"
                    className={cn(
                      'text-ink-muted transition-transform duration-fast',
                      expandedVersion === v.version_number && 'rotate-90',
                    )}
                  />
                  <span className="text-small font-medium text-ink">v{v.version_number}</span>
                  {v.version_number === readiness.data?.current_version ? (
                    <StampBadge tone="success">current</StampBadge>
                  ) : null}
                  <span className="text-caption text-ink-muted tabular-nums">
                    {new Date(v.published_at).toLocaleString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-caption text-ink-muted">
                  <span>{v.student_count} students</span>
                  {v.average_percentage != null ? (
                    <span>avg {v.average_percentage.toFixed(1)}%</span>
                  ) : null}
                  {v.published_by_name ? <span>by {v.published_by_name}</span> : null}
                </div>
              </button>
              {expandedVersion === v.version_number ? (
                <VersionDetail
                  termId={termId!}
                  versionNumber={v.version_number}
                />
              ) : null}
            </section>
          ))}
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Snapshots are frozen per version and consumed by report cards and analytics.
        Re-publishing creates a new version without altering historical snapshots.
      </p>

      {termId ? (
        <PublishSnapshotDrawer
          open={publishOpen}
          onClose={() => setPublishOpen(false)}
          termId={termId}
          termName={term.data?.name ?? ''}
          readiness={readiness.data}
          onPublished={() => void snapshots.refetch()}
        />
      ) : null}
    </PageWrapper>
  );
}

function VersionDetail({
  termId,
  versionNumber,
}: {
  termId: string;
  versionNumber: number;
}) {
  const detail = useSnapshotVersion(termId, versionNumber);

  if (detail.isLoading) {
    return (
      <div className="border-t border-line p-4">
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  const rows = detail.data?.students ?? [];

  return (
    <div className="border-t border-line">
      <div className="max-h-[420px] overflow-auto">
        <table className="w-full text-small">
          <thead className="sticky top-0 bg-paper-sunk z-10">
            <tr>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">Student</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">Class</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">P</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">A</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">L</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">Days</th>
              <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-20">%</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.student_id} className="border-t border-line">
                <td className="px-3 py-2">
                  <div className="text-small text-ink">{r.full_name}</div>
                  <div className="text-caption text-ink-muted font-mono">{r.admission_number}</div>
                </td>
                <td className="px-3 py-2 text-caption text-ink-muted">
                  {r.grade_name ?? '—'}{r.stream_name ? ` · ${r.stream_name}` : ''}
                </td>
                <td className="px-3 py-2 text-right text-small tabular-nums text-state-ok">{r.present_days}</td>
                <td className="px-3 py-2 text-right text-small tabular-nums text-state-danger">{r.absent_days}</td>
                <td className="px-3 py-2 text-right text-small tabular-nums text-state-warn">{r.late_days}</td>
                <td className="px-3 py-2 text-right text-small tabular-nums text-ink-muted">{r.total_school_days}</td>
                <td className={cn(
                  'px-3 py-2 text-right text-small tabular-nums font-medium',
                  r.percentage != null && r.percentage >= 90 ? 'text-state-ok'
                    : r.percentage != null && r.percentage < 60 ? 'text-state-danger'
                    : 'text-ink',
                )}>
                  {r.percentage != null ? `${r.percentage.toFixed(1)}%` : '—'}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-small text-ink-muted">
                  No students in this snapshot.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}