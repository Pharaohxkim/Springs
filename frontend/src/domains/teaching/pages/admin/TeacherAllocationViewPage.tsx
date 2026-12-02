import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowSquareOut, Users, Clock,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, Separator, RuledRule, cn,
} from '@/foundation/design';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useTeacherAllocations } from '../../hooks';
import { WorkloadPill } from '../../components/allocation/WorkloadPill';

export default function TeacherAllocationViewPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { data, isLoading, error } = useTeacherAllocations(id);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (error || !data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Teacher not found"
          action={<Button variant="secondary" onClick={() => nav('/teaching/allocations')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  // Group allocations by stream
  const byStream = new Map<string, typeof data.allocations>();
  for (const a of data.allocations) {
    const arr = byStream.get(a.stream_id) ?? [];
    arr.push(a);
    byStream.set(a.stream_id, arr);
  }

  return (
    <PageWrapper>
      <PageHeader
        title={data.teacher.full_name}
        subtitle={`${data.teacher.position}${data.teacher.department ? ` · ${data.teacher.department}` : ''}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Allocations', to: '/teaching/allocations' },
          { label: data.teacher.full_name },
        ]}
        actions={
          <Button variant="ghost" size="md" onClick={() => nav('/teaching/allocations')}>
            <ArrowLeft size={16} weight="bold" />
            Back
          </Button>
        }
      />

      <DetailLayout
        main={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-h4 font-display text-ink">
                  Allocations
                  <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
                    ({data.allocations.length})
                  </span>
                </h2>
                <WorkloadPill periods={data.summary.total_periods} />
              </div>

              {data.allocations.length === 0 ? (
                <p className="text-small text-ink-muted">No allocations yet.</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {Array.from(byStream.entries()).map(([streamId, rows]) => {
                    const first = rows[0];
                    const streamTotal = rows.reduce(
                      (s, r) => s + r.periods_per_week,
                      0,
                    );
                    return (
                      <div key={streamId}>
                        <div className="flex items-baseline justify-between gap-2 mb-2">
                          <div>
                            <Link
                              to={`/teaching/allocations/stream/${streamId}`}
                              className="text-small font-medium text-ink hover:underline"
                            >
                              {first.stream_name}
                            </Link>
                            <span className="text-caption text-ink-muted ml-1.5">
                              {first.grade_name}
                            </span>
                          </div>
                          <span className="text-caption text-ink-muted tabular-nums">
                            {streamTotal} periods
                          </span>
                        </div>
                        <div className="bg-paper border border-line rounded-md overflow-hidden">
                          <table className="w-full">
                            <tbody>
                              {rows.map((a) => (
                                <tr
                                  key={a.id}
                                  className="border-t border-line first:border-t-0 hover:bg-paper-sunk/40 transition-colors duration-fast"
                                >
                                  <td className="px-3 py-2">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                                        style={{ backgroundColor: a.subject_color }}
                                        aria-hidden
                                      />
                                      <span className="text-small text-ink">
                                        {a.subject_name}
                                      </span>
                                      <span className="font-mono text-caption text-ink-muted">
                                        {a.subject_code}
                                      </span>
                                      {a.has_active_substitute ? (
                                        <StampBadge tone="warning">sub</StampBadge>
                                      ) : null}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2 text-right text-caption tabular-nums text-ink-muted">
                                    {a.periods_per_week} periods/wk
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <RuledRule />
            <p className="text-caption text-ink-muted">
              Allocations are managed from the stream editor. Use the links above to
              drill into a stream and reassign.
            </p>
          </>
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Workload
              </div>
              <dl className="flex flex-col gap-3 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Periods / week</dt>
                  <dd className="tabular-nums text-ink font-medium">
                    {data.summary.total_periods}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Streams</dt>
                  <dd className="tabular-nums text-ink">{data.summary.stream_count}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Subjects</dt>
                  <dd className="tabular-nums text-ink">{data.summary.subject_count}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Allocations</dt>
                  <dd className="tabular-nums text-ink">{data.summary.allocation_count}</dd>
                </div>
              </dl>
              <Separator className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Employee #</div>
                <div className="font-mono text-ink mt-0.5">{data.teacher.employee_number}</div>
              </div>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                <li>
                  <Link
                    to={`/people/staff/${data.teacher.profile_id}`}
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    Staff record
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
                <li>
                  <Link
                    to={`/identity/users/${data.teacher.profile_id}`}
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    User account
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
                <li>
                  <Link to="/teaching/allocations" className="text-petrol hover:underline">
                    All allocations
                  </Link>
                </li>
              </ul>
            </section>
          </>
        }
      />
    </PageWrapper>
  );
}