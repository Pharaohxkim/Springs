import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight, CalendarBlank, CheckCircle, Clock, WarningCircle, ArrowClockwise,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Select, StampBadge, Skeleton, EmptyState,
  RuledRule, useToast, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useRegisters, useMyToday } from '../hooks';
import { RegisterStatusBadge } from '../components/RegisterStatusBadge';
import { formatDate, todayIso } from '../constants';

const RANGE_OPTIONS = [
  { value: '7', label: 'Last 7 days' },
  { value: '14', label: 'Last 14 days' },
  { value: '30', label: 'Last 30 days' },
];

export default function AttendanceDashboardPage() {
  const nav = useNavigate();
  const toast = useToast();
  const today = todayIso();
  const [range, setRange] = useState('7');
  const [statusFilter, setStatusFilter] = useState('');

  const fromDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() - Number(range));
    return d.toISOString().slice(0, 10);
  })();

  const registers = useRegisters({
    from_date: fromDate,
    to_date: today,
    status: statusFilter || null,
    limit: 200,
  });
  const myToday = useMyToday();

  const items = registers.data?.items ?? [];

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Attendance"
        subtitle="Daily registers for every class."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Attendance' }]}
        actions={
          <button
            type="button"
            onClick={() => {
              void registers.refetch();
              void myToday.refetch();
              toast.info('Refreshed');
            }}
            className="text-caption text-ink-muted hover:text-ink inline-flex items-center gap-1"
          >
            <ArrowClockwise size={12} weight="bold" />
            Refresh
          </button>
        }
      />

      {/* My today panel for class teachers */}
      {myToday.data && myToday.data.streams.length > 0 ? (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-h4 font-display text-ink">Today</h2>
            <span className="text-caption text-ink-muted">{formatDate(today)}</span>
          </div>
          {!myToday.data.is_school_day ? (
            <div className="rounded-md border border-line bg-paper-sunk/50 p-3 text-small text-ink-muted">
              Not a school day — no registers today.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {myToday.data.streams.map((s) => (
                <Link
                  key={s.stream_id}
                  to={`/attendance/register/${s.stream_id}/${today}`}
                  className="flex items-center justify-between gap-2 rounded-md border border-line bg-paper-raised p-4 hover:bg-paper-sunk transition-colors duration-fast press"
                >
                  <div className="min-w-0">
                    <div className="text-small font-medium text-ink truncate">
                      {s.stream_name}
                    </div>
                    <div className="text-caption text-ink-muted">{s.grade_name}</div>
                    <div className="mt-1 text-caption">
                      {s.register_status ? (
                        <RegisterStatusBadge status={s.register_status} />
                      ) : (
                        <StampBadge tone="draft">Not opened</StampBadge>
                      )}
                      {s.roster_count > 0 ? (
                        <span className="ml-2 text-ink-muted">
                          {s.marked_count}/{s.roster_count} marked
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <ArrowRight size={14} className="text-ink-muted shrink-0" weight="bold" />
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="w-40">
          <Select value={range} onValueChange={setRange} options={RANGE_OPTIONS} />
        </div>
        <div className="w-44">
          <Select
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'in_progress', label: 'In progress' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'reopened', label: 'Reopened' },
            ]}
          />
        </div>
        <span className="text-caption text-ink-muted ml-auto">
          {registers.data?.total ?? 0} register{registers.data?.total === 1 ? '' : 's'}
        </span>
      </div>

      {registers.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No registers in this range"
          description="Class teachers open registers daily. They appear here as they're created."
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Date</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Class</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Class teacher</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Marked</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Status</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => nav(`/attendance/register/${r.stream_id}/${r.register_date}`)}
                  className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                >
                  <td className="px-4 py-3 text-small text-ink tabular-nums">
                    {formatDate(r.register_date)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-small text-ink">{r.stream_name}</div>
                    <div className="text-caption text-ink-muted">{r.grade_name}</div>
                  </td>
                  <td className="px-4 py-3 text-caption text-ink-muted">
                    {r.class_teacher_name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums">
                    <span className={cn(
                      r.marked_count < r.roster_count ? 'text-state-warn' : 'text-ink',
                    )}>
                      {r.marked_count}/{r.roster_count}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <RegisterStatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <ArrowRight size={14} className="text-ink-muted" weight="bold" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Registers auto-lock when submitted. Reopening is audited.
      </p>
    </PageWrapper>
  );
}