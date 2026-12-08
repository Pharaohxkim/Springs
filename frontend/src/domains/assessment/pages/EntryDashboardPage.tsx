import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, CheckCircle, WarningCircle, Clock, ClipboardText, ArrowClockwise,
} from '@phosphor-icons/react';
import {
  PageHeader, StampBadge, Skeleton, EmptyState, Select, useToast, RuledRule, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCurrentExam, useEntryDashboard } from '../hooks';
import type { EntryDashboardItem } from '../types';

function statusBadge(status: string) {
  switch (status) {
    case 'pending': return <StampBadge tone="draft">Not started</StampBadge>;
    case 'in_progress': return <StampBadge tone="warning">In progress</StampBadge>;
    case 'returned': return <StampBadge tone="danger">Returned</StampBadge>;
    case 'submitted': return <StampBadge tone="info">Submitted</StampBadge>;
    case 'reviewed': return <StampBadge tone="success">Reviewed</StampBadge>;
    case 'published': return <StampBadge tone="success">Published</StampBadge>;
    default: return <StampBadge tone="neutral">{status}</StampBadge>;
  }
}

export default function EntryDashboardPage() {
  const nav = useNavigate();
  const toast = useToast();
  const current = useCurrentExam();
  const examId = current.data?.id;
  const entries = useEntryDashboard(examId);

  const [statusFilter, setStatusFilter] = useState('');

  const items = useMemo(() => {
    const list = entries.data ?? [];
    if (!statusFilter) return list;
    return list.filter((e) => e.status === statusFilter);
  }, [entries.data, statusFilter]);

  const grouped = useMemo(() => {
    const m = new Map<string, { gradeName: string; streamName: string; items: EntryDashboardItem[] }>();
    for (const e of items) {
      const key = `${e.grade_name}::${e.stream_name}`;
      const existing = m.get(key) ?? {
        gradeName: e.grade_name,
        streamName: e.stream_name,
        items: [],
      };
      existing.items.push(e);
      m.set(key, existing);
    }
    return Array.from(m.values()).sort((a, b) =>
      a.gradeName.localeCompare(b.gradeName) || a.streamName.localeCompare(b.streamName),
    );
  }, [items]);

  const pendingCount = (entries.data ?? []).filter((e) => e.can_edit).length;
  const returnedCount = (entries.data ?? []).filter((e) => e.status === 'returned').length;

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Mark entry"
        subtitle={
          current.data
            ? `${current.data.name} · ${pendingCount} entr${pendingCount === 1 ? 'y' : 'ies'} to complete`
            : 'No current exam'
        }
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Mark entry' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {current.data ? (
              <StampBadge tone="info">{current.data.name}</StampBadge>
            ) : null}
            <button
              type="button"
              onClick={() => void entries.refetch()}
              className="text-caption text-ink-muted hover:text-ink inline-flex items-center gap-1"
            >
              <ArrowClockwise size={12} weight="bold" />
              Refresh
            </button>
          </div>
        }
      />

      {returnedCount > 0 ? (
        <div className="rounded-md border border-state-warn/40 bg-state-warn/5 p-3 mb-4 flex items-start gap-2 text-small">
          <WarningCircle size={16} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
          <span>
            <strong className="font-medium text-ink">{returnedCount} returned</strong>{' '}
            by the reviewer. Fix the marked issues and resubmit.
          </span>
        </div>
      ) : null}

      {!current.isLoading && !current.data ? (
        <EmptyState
          title="No current exam"
          description="Mark entry opens when an exam is in the entry_open phase for the current term."
        />
      ) : entries.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : (entries.data ?? []).length === 0 ? (
        <EmptyState
          title="No entries assigned"
          description="You have no mark entry responsibilities for this exam. Contact the principal if this is unexpected."
        />
      ) : (
        <>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-44">
              <Select
                value={statusFilter}
                onValueChange={setStatusFilter}
                options={[
                  { value: '', label: 'All statuses' },
                  { value: 'pending', label: 'Not started' },
                  { value: 'in_progress', label: 'In progress' },
                  { value: 'returned', label: 'Returned' },
                  { value: 'submitted', label: 'Submitted' },
                  { value: 'reviewed', label: 'Reviewed' },
                ]}
              />
            </div>
            <span className="text-caption text-ink-muted">
              {items.length} entr{items.length === 1 ? 'y' : 'ies'}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {grouped.map((g) => (
              <section key={`${g.gradeName}-${g.streamName}`} className="bg-paper-raised border border-line rounded-md overflow-hidden">
                <header className="px-4 py-2.5 bg-paper-sunk border-b border-line">
                  <div className="text-small font-medium text-ink">
                    {g.gradeName} · {g.streamName}
                  </div>
                </header>
                <table className="w-full">
                  <tbody>
                    {g.items.map((e) => (
                      <tr
                        key={e.subject_id}
                        onClick={() =>
                          nav(`/assessment/entry/${e.exam_id}/${e.stream_id}/${e.subject_id}`)
                        }
                        className="border-t border-line first:border-t-0 hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: e.subject_color }}
                              aria-hidden
                            />
                            <span className="text-small text-ink">{e.subject_name}</span>
                            <span className="font-mono text-caption text-ink-muted">{e.subject_code}</span>
                          </div>
                          {e.return_reason ? (
                            <div className="text-caption text-state-warn mt-1 pl-4">
                              Returned: {e.return_reason}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {statusBadge(e.status)}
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
        </>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        You only see entries where you are the assigned marker or the class teacher.
      </p>
    </PageWrapper>
  );
}