import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle, WarningCircle, Clock, TrendUp,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Skeleton, EmptyState, RuledRule, StampBadge,
  cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCurrentTermId, useStudentDailyTrail, useStudentSummary } from '../hooks';

function lastNDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

const DAYS = 21;

export default function StudentAttendancePage() {
  const { studentId } = useParams<{ studentId: string }>();
  const nav = useNavigate();
  const termId = useCurrentTermId();
  const summary = useStudentSummary(studentId, termId.data ?? undefined);
  const trail = useStudentDailyTrail(
    studentId,
    lastNDays(DAYS),
    new Date().toISOString().slice(0, 10),
  );

  const trailMap = useMemo(() => {
    const m = new Map<string, { status: string; reason: string | null }>();
    for (const t of trail.data ?? []) m.set(t.date, { status: t.status, reason: t.reason });
    return m;
  }, [trail.data]);

  const dayCells = useMemo(() => {
    const out: Array<{ iso: string; day: string; inRange: boolean }> = [];
    const today = new Date();
    for (let i = DAYS - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      out.push({
        iso: d.toISOString().slice(0, 10),
        day: d.getDate().toString(),
        inRange: true,
      });
    }
    return out;
  }, []);

  if (!termId.data) {
    return (
      <PageWrapper>
        <PageHeader title="Attendance" breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Attendance', to: '/attendance' }]} />
        <EmptyState
          title="No current term"
          description="Attendance is only available during an active term."
        />
      </PageWrapper>
    );
  }

  if (summary.isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-4" />
        <Skeleton className="h-64 w-full rounded-md" />
      </PageWrapper>
    );
  }

  if (summary.error || !summary.data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Attendance not accessible"
          description={summary.error?.message ?? 'You may not have access to this record.'}
          action={<Button variant="secondary" onClick={() => nav(-1)}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const s = summary.data;
  const pct = s.percentage ?? 0;
  const pctTone =
    pct >= 90 ? 'text-state-ok' :
    pct >= 75 ? 'text-ink' :
    pct >= 60 ? 'text-state-warn' :
    'text-state-danger';

  return (
    <PageWrapper>
      <PageHeader
        title={s.student.full_name}
        subtitle={`Term attendance · ${s.total_days} days on register`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Attendance', to: '/attendance' },
          { label: s.student.full_name },
        ]}
        actions={
          <Button variant="ghost" size="sm" onClick={() => nav(-1)}>
            <ArrowLeft size={14} weight="bold" />
            Back
          </Button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <StatCard label="Percentage" value={`${pct.toFixed(1)}%`} tone={pctTone as never} />
        <StatCard label="Present" value={s.present_days} tone="success" icon={CheckCircle} />
        <StatCard label="Absent" value={s.absent_days} tone="danger" icon={WarningCircle} />
        <StatCard label="Late" value={s.late_days} tone="warn" icon={Clock} />
        <StatCard label="Days" value={s.total_days} tone="neutral" icon={TrendUp} />
      </div>

      {/* Recent days heatmap */}
      <section className="bg-paper-raised border border-line rounded-md p-5 mb-6">
        <h2 className="text-h4 font-display text-ink mb-3">Last {DAYS} days</h2>
        <div className="grid grid-cols-7 gap-1">
          {dayCells.map((d) => {
            const mark = trailMap.get(d.iso);
            const bg = !mark ? 'bg-paper-sunk/60 border-line'
              : mark.status === 'present' ? 'bg-state-ok/20 border-state-ok/40'
              : mark.status === 'absent' ? 'bg-state-danger/20 border-state-danger/40'
              : 'bg-state-warn/20 border-state-warn/40';
            const fg = !mark ? 'text-ink-muted'
              : mark.status === 'present' ? 'text-state-ok'
              : mark.status === 'absent' ? 'text-state-danger'
              : 'text-state-warn';
            return (
              <div
                key={d.iso}
                className={cn('aspect-square rounded-sm border flex items-center justify-center text-caption tabular-nums', bg, fg)}
                title={mark ? `${d.iso} — ${mark.status}${mark.reason ? ` (${mark.reason})` : ''}` : `${d.iso} — no register`}
              >
                {d.day}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-3 text-caption text-ink-muted flex-wrap">
          <LegendDot color="bg-state-ok/40" label="Present" />
          <LegendDot color="bg-state-danger/40" label="Absent" />
          <LegendDot color="bg-state-warn/40" label="Late" />
          <LegendDot color="bg-paper-sunk border border-line" label="No data" />
        </div>
      </section>

      {/* Monthly breakdown */}
      {s.monthly.length > 0 ? (
        <section className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <header className="px-4 py-2.5 bg-paper-sunk border-b border-line">
            <h2 className="text-h4 font-display text-ink">Monthly breakdown</h2>
          </header>
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk/40 text-left">
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Month</th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Present</th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Absent</th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Late</th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Days</th>
                <th className="px-4 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">%</th>
              </tr>
            </thead>
            <tbody>
              {s.monthly.map((m) => {
                const p = m.total > 0 ? ((m.present + m.late) / m.total) * 100 : 0;
                return (
                  <tr key={m.month} className="border-t border-line">
                    <td className="px-4 py-2 text-small text-ink">{m.month}</td>
                    <td className="px-4 py-2 text-small tabular-nums text-right text-state-ok">{m.present}</td>
                    <td className="px-4 py-2 text-small tabular-nums text-right text-state-danger">{m.absent}</td>
                    <td className="px-4 py-2 text-small tabular-nums text-right text-state-warn">{m.late}</td>
                    <td className="px-4 py-2 text-small tabular-nums text-right text-ink-muted">{m.total}</td>
                    <td className="px-4 py-2 text-small tabular-nums text-right text-ink">{p.toFixed(1)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Attendance is only from submitted registers. Registers in progress or reopened are excluded.
      </p>
    </PageWrapper>
  );
}

function StatCard({
  label, value, tone, icon: Icon,
}: {
  label: string;
  value: string | number;
  tone: 'text-state-ok' | 'text-state-danger' | 'text-state-warn' | 'text-ink' | 'neutral';
  icon?: React.ComponentType<{ size?: number; weight?: 'bold' | 'fill'; className?: string }>;
}) {
  const toneCls = tone === 'neutral' ? 'text-ink' : tone;
  return (
    <div className="bg-paper-raised border border-line rounded-md p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">{label}</span>
        {Icon ? <Icon size={14} className="text-ink-muted" weight="fill" /> : null}
      </div>
      <div className={cn('text-h3 font-display tabular-nums', toneCls)}>{value}</div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('inline-block h-3 w-3 rounded-sm', color)} />
      {label}
    </span>
  );
}