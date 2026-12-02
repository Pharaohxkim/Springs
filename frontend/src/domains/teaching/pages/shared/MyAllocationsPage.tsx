import { Link } from 'react-router-dom';
import { Info, ArrowSquareOut, Clock, Users } from '@phosphor-icons/react';
import {
  PageHeader, StampBadge, Skeleton, EmptyState, RuledRule, cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useMyScope } from '@/foundation/session/useMyScope';
import { useTeacherAllocations } from '../../hooks';
import { WorkloadPill } from '../../components/allocation/WorkloadPill';

export default function MyAllocationsPage() {
  const { scope } = useMyScope();
  const teacherProfileId = scope?.staff_record_id ? scope.display_name ? undefined : undefined : undefined;
  // We use the scope to get the caller's profile. But scope doesn't expose
  // profile_id directly — it has display_name and role_labels. Better: read
  // auth.uid() from the supabase session via the RPC that accepts self.

  // Actually, useTeacherAllocations requires the profile_id. Since we're the
  // caller, we know our own id from the session.
  // The RPC handles the case where p_teacher_profile_id = auth.uid() by not
  // requiring workload.read_all.

  // Use the current user's ID. Simplest: call supabase.auth.getUser in a hook.
  // For simplicity here we pull it from the scope — but scope doesn't have it.
  // We'll pass a special value and handle in the RPC. Actually the RPC needs
  // a real UUID. Since the entry page is only reached when the caller lacks
  // manage, they'll have their own id via auth.uid() — let's fetch it.

  // For the current build, fetch self id via supabase.auth.getUser.
  return (
    <PageWrapper>
      <MyAllocationsContent />
    </PageWrapper>
  );
}

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

function useMyUserId() {
  return useQuery<string | null>({
    queryKey: ['foundation', 'my-user-id'],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user?.id ?? null;
    },
    staleTime: Infinity,
  });
}

function MyAllocationsContent() {
  const me = useMyUserId();
  const { data, isLoading } = useTeacherAllocations(me.data ?? undefined);

  if (isLoading || !data) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const byStream = new Map<string, typeof data.allocations>();
  for (const a of data.allocations) {
    const arr = byStream.get(a.stream_id) ?? [];
    arr.push(a);
    byStream.set(a.stream_id, arr);
  }

  return (
    <>
      <PageHeader
        title="My teaching"
        subtitle="Your allocations across the school."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'My teaching' },
        ]}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <SummaryCard label="Periods / week" value={data.summary.total_periods} icon={Clock} />
        <SummaryCard label="Streams" value={data.summary.stream_count} icon={Users} />
        <SummaryCard label="Subjects" value={data.summary.subject_count} icon={Users} />
        <SummaryCard label="Allocations" value={data.summary.allocation_count} icon={Users} />
      </div>

      {data.allocations.length === 0 ? (
        <EmptyState
          title="No allocations yet"
          description="Your schedule will appear here once the administrator assigns you subjects."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {Array.from(byStream.entries()).map(([streamId, rows]) => {
            const first = rows[0];
            return (
              <section
                key={streamId}
                className="bg-paper-raised border border-line rounded-md overflow-hidden"
              >
                <header className="flex items-center justify-between gap-2 px-4 py-2.5 bg-paper-sunk/40 border-b border-line">
                  <div>
                    <span className="text-small font-medium text-ink">{first.stream_name}</span>
                    <span className="text-caption text-ink-muted ml-1.5">
                      {first.grade_name}
                    </span>
                  </div>
                  <Link
                    to={`/teaching/allocations/stream/${streamId}`}
                    className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    Stream view
                    <ArrowSquareOut size={11} weight="bold" />
                  </Link>
                </header>
                <table className="w-full">
                  <tbody>
                    {rows.map((a) => (
                      <tr
                        key={a.id}
                        className="border-t border-line first:border-t-0"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: a.subject_color }}
                              aria-hidden
                            />
                            <span className="text-small text-ink">{a.subject_name}</span>
                            <span className="font-mono text-caption text-ink-muted">
                              {a.subject_code}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right text-caption tabular-nums text-ink-muted">
                          {a.periods_per_week} periods/week
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {a.has_active_substitute ? (
                            <StampBadge tone="warning">substituted</StampBadge>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4 flex items-center gap-1.5">
        <Info size={12} weight="bold" />
        Contact the administrator if an allocation looks wrong.
      </p>
    </>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ size?: number; weight?: 'bold' | 'fill' | 'duotone'; className?: string }>;
}) {
  return (
    <div className="bg-paper-raised border border-line rounded-md p-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
          {label}
        </span>
        <Icon size={14} className="text-ink-muted" />
      </div>
      <div className="text-h2 font-display tabular-nums text-ink">{value}</div>
    </div>
  );
}