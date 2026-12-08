import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BookOpen, ChartBar, Warning, WarningOctagon,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Select, StampBadge, Skeleton, EmptyState, cn,
} from '@/foundation/design';
import { useCan } from '@/foundation/permissions';
import { PageWrapper, SearchInput, useDebounced } from '@/domains/_shared/ui';
import { useGrades } from '@/domains/academic';
import { useTimetableOverview } from '../../hooks';
import type { TimetableOverviewStream } from '../../types';

function statusOf(s: TimetableOverviewStream): {
  tone: 'success' | 'warning' | 'draft' | 'danger';
  label: string;
  detail: string;
} {
  if (!s.published_version && !s.has_draft) {
    return { tone: 'draft', label: 'No schedule', detail: 'Not started' };
  }
  if (!s.published_version) {
    return { tone: 'warning', label: 'Draft only', detail: 'Not published' };
  }
  if (s.stale_slot_count > 0) {
    return {
      tone: 'danger',
      label: 'Stale',
      detail: `v${s.published_version.version_number} · ${s.stale_slot_count} stale`,
    };
  }
  const daysAgo = Math.floor(
    (Date.now() - new Date(s.published_version.published_at).getTime()) / (1000 * 60 * 60 * 24),
  );
  const relative =
    daysAgo === 0 ? 'today' : daysAgo === 1 ? 'yesterday' : `${daysAgo}d ago`;
  return {
    tone: 'success',
    label: `Published v${s.published_version.version_number}`,
    detail: relative,
  };
}

export default function TimetableLandingPage() {
  const nav = useNavigate();
  const grades = useGrades();
  const overview = useTimetableOverview();
  const { allowed: canReadAll } = useCan('teaching.timetable.read_all');
  const { allowed: canAmend } = useCan('teaching.timetable.amend');
  const [search, setSearch] = useState('');
  const [gradeId, setGradeId] = useState('');
  const debouncedSearch = useDebounced(search, 200);

  const streams = overview.data?.streams ?? [];

  const filtered = useMemo(() => {
    let list = streams;
    if (gradeId) list = list.filter((s) => s.grade_id === gradeId);
    if (debouncedSearch) {
      const l = debouncedSearch.toLowerCase();
      list = list.filter(
        (s) =>
          s.stream_name.toLowerCase().includes(l) ||
          s.grade_name.toLowerCase().includes(l),
      );
    }
    return list;
  }, [streams, gradeId, debouncedSearch]);

  const stats = useMemo(() => {
    const published = streams.filter((s) => s.published_version && s.stale_slot_count === 0).length;
    const drafts = streams.filter((s) => !s.published_version && s.has_draft).length;
    const stale = streams.filter((s) => s.stale_slot_count > 0).length;
    const empty = streams.filter((s) => !s.published_version && !s.has_draft).length;
    return { published, drafts, stale, empty };
  }, [streams]);

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Timetable"
        subtitle="Review timetable status and schedules by stream."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable' },
        ]}
        actions={
          canReadAll ? (
            <>
              <Link to="/teaching/timetable/templates">
                <Button variant="secondary" size="md">
                  <BookOpen size={14} weight="bold" />
                  Templates
                </Button>
              </Link>
              <Link to="/teaching/timetable/rooms">
                <Button variant="secondary" size="md">
                  <ChartBar size={14} weight="bold" />
                  Rooms
                </Button>
              </Link>
            </>
          ) : null
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="Published" value={stats.published} tone="success" />
        <StatCard label="Draft only" value={stats.drafts} tone="warn" />
        <StatCard label="Stale" value={stats.stale} tone="danger" />
        <StatCard label="Not started" value={stats.empty} tone="neutral" />
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search stream or grade…"
        />
        <div className="w-44">
          <Select
            value={gradeId}
            onValueChange={setGradeId}
            options={[
              { value: '', label: 'All grades' },
              ...(grades.data ?? []).map((g) => ({ value: g.id, label: g.name })),
            ]}
          />
        </div>
      </div>

      {overview.isLoading ? (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="px-4 py-3 border-t border-line first:border-t-0 flex items-center gap-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-16 ml-auto" />
            </div>
          ))}
        </div>
      ) : overview.isError && !overview.data ? (
        <EmptyState
          title="Could not load timetable"
          description={
            overview.error instanceof Error
              ? overview.error.message
              : 'Check your connection and try again.'
          }
          action={
            <Button variant="secondary" onClick={() => { void overview.refetch(); }}>
              Retry
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No streams"
          description={
            search || gradeId
              ? 'No streams match your filters.'
              : 'No active streams found for the current year.'
          }
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Stream</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-32">Status</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-40">Detail</th>
                <th className="w-24" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const st = statusOf(s);
                return (
                  <tr
                    key={s.stream_id}
                    onClick={() => {
                      nav(
                        canAmend
                          ? `/teaching/timetable/stream/${s.stream_id}`
                          : `/teaching/timetable/view/${s.stream_id}`,
                      );
                    }}
                    className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="text-small font-medium text-ink">{s.stream_name}</div>
                      <div className="text-caption text-ink-muted">{s.grade_name} · {s.year_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StampBadge tone={st.tone}>{st.label}</StampBadge>
                    </td>
                    <td className="px-4 py-3 text-caption text-ink-muted">
                      {st.tone === 'danger' ? (
                        <span className="inline-flex items-center gap-1 text-state-danger">
                          <WarningOctagon size={11} weight="fill" />
                          {st.detail}
                        </span>
                      ) : st.tone === 'warning' ? (
                        <span className="inline-flex items-center gap-1 text-state-warn">
                          <Warning size={11} weight="fill" />
                          {st.detail}
                        </span>
                      ) : (
                        st.detail
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ArrowRight size={14} className="text-ink-muted ml-auto" weight="bold" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageWrapper>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'success' | 'warn' | 'danger' | 'neutral';
}) {
  return (
    <div className="bg-paper-raised border border-line rounded-md p-4">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
        {label}
      </div>
      <div
        className={cn(
          'text-h2 font-display tabular-nums',
          tone === 'success' ? 'text-state-ok' :
          tone === 'warn' ? 'text-state-warn' :
          tone === 'danger' ? 'text-state-danger' :
          'text-ink',
        )}
      >
        {value}
      </div>
    </div>
  );
}