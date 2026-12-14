import { Link } from 'react-router-dom';
import { ArrowRight, Users } from '@phosphor-icons/react';
import {
  PageHeader, Avatar, Skeleton, EmptyState, RuledRule, StampBadge, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useCurrentTermId, useMyChildrenAttendance } from '../hooks';

export default function GuardianChildrenAttendancePage() {
  const termId = useCurrentTermId();
  const children = useMyChildrenAttendance(termId.data ?? undefined);

  return (
    <PageWrapper>
      <PageHeader
        title="Children's attendance"
        subtitle="Per-child attendance for the current term"
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Attendance', to: '/attendance' },
          { label: 'Children' },
        ]}
      />

      {children.isLoading || termId.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-md" />)}
        </div>
      ) : (children.data ?? []).length === 0 ? (
        <EmptyState
          title="No children linked"
          description="Contact your school office to link your login to your children's records."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {(children.data ?? []).map((c) => {
            const s = c.summary;
            const pct = s?.percentage ?? null;
            const tone =
              pct == null ? 'text-ink-muted' :
              pct >= 90 ? 'text-state-ok' :
              pct >= 75 ? 'text-ink' :
              pct >= 60 ? 'text-state-warn' :
              'text-state-danger';
            return (
              <Link
                key={c.student_id}
                to={`/attendance/students/${c.student_id}`}
                className="flex items-center gap-3 rounded-md border border-line bg-paper-raised p-4 hover:bg-paper-sunk transition-colors duration-fast press"
              >
                <Avatar name={c.full_name} seed={c.student_id} src={c.photo_url} size={44} />
                <div className="flex-1 min-w-0">
                  <div className="text-small font-medium text-ink truncate">{c.full_name}</div>
                  <div className="text-caption text-ink-muted">
                    {c.admission_number}
                    {c.grade_name ? ` · ${c.grade_name}${c.stream_name ? ` · ${c.stream_name}` : ''}` : ''}
                  </div>
                  {s ? (
                    <div className="mt-1 flex items-center gap-3 text-caption flex-wrap">
                      <span className={cn('font-medium tabular-nums', tone)}>
                        {pct != null ? `${pct.toFixed(1)}%` : '—'}
                      </span>
                      <span className="text-ink-muted">
                        {s.present_days}P · {s.absent_days}A · {s.late_days}L
                      </span>
                      {s.total_days === 0 ? <StampBadge tone="draft">No data</StampBadge> : null}
                    </div>
                  ) : (
                    <div className="mt-1 text-caption text-ink-muted">No attendance recorded yet.</div>
                  )}
                </div>
                <ArrowRight size={14} className="text-ink-muted shrink-0" weight="bold" />
              </Link>
            );
          })}
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4 flex items-center gap-1.5">
        <Users size={12} />
        Only submitted registers contribute to these percentages.
      </p>
    </PageWrapper>
  );
}