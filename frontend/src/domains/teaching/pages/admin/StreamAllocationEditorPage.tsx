import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, DotsThreeVertical, Info, Plus, Users,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, IconButton, ContextMenu,
  Skeleton, EmptyState, Separator, useToast, cn,
} from '@/foundation/design';
import { Can, useCan } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useStreamAllocationSummary, useCreateAllocation, useUpdateAllocation, useSetAllocationActive, useBulkAllocate } from '../../hooks';
import { AllocationTeacherPicker } from '../../components/allocation/AllocationTeacherPicker';
import { BulkAllocateDrawer } from '../../components/allocation/BulkAllocateDrawer';
import { WorkloadPill } from '../../components/allocation/WorkloadPill';

export default function StreamAllocationEditorPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { allowed: canManage } = useCan('teaching.allocation.manage');
  const { data, isLoading, error, refetch } = useStreamAllocationSummary(id);
  const create = useCreateAllocation();
  const update = useUpdateAllocation();
  const setActive = useSetAllocationActive();
  const bulk = useBulkAllocate();

  const [bulkOpen, setBulkOpen] = useState(false);

  if (isLoading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (error || !data) {
    return (
      <PageWrapper size="full">
        <EmptyState
          title="Stream not found"
          action={<Button variant="secondary" onClick={() => nav('/teaching/allocations')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const yearLocked = !!data.stream.year_locked_at;
  const unassigned = data.summary.total_subjects - data.summary.assigned_count;

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.stream.name}
        subtitle={`${data.stream.grade_name} · ${data.stream.year_name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Allocations', to: '/teaching/allocations' },
          { label: data.stream.name },
        ]}
        actions={
          <>
            <Button variant="ghost" size="md" onClick={() => nav('/teaching/allocations')}>
              <ArrowLeft size={16} weight="bold" />
              Back
            </Button>
            <Can permission="teaching.allocation.manage">
              <Button
                variant="primary"
                size="md"
                onClick={() => setBulkOpen(true)}
                disabled={yearLocked}
              >
                <Plus size={16} weight="bold" />
                Bulk allocate
              </Button>
            </Can>
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard label="Subjects" value={data.summary.total_subjects} />
        <StatCard label="Assigned" value={data.summary.assigned_count} tone="success" />
        <StatCard
          label="Unassigned"
          value={unassigned}
          tone={unassigned > 0 ? 'warn' : 'neutral'}
        />
        <StatCard
          label="Periods/Week"
          value={`${data.summary.total_periods_assigned} / ${data.summary.total_periods_suggested}`}
          tone={
            data.summary.total_periods_assigned === data.summary.total_periods_suggested
              ? 'success'
              : data.summary.total_periods_assigned < data.summary.total_periods_suggested
                ? 'warn'
                : 'neutral'
          }
        />
      </div>

      {unassigned > 0 ? (
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 mb-6 text-small flex items-start gap-2">
          <Info size={16} weight="bold" className="text-state-warn shrink-0 mt-0.5" />
          <span>
            <strong className="font-medium text-ink">
              {unassigned} subject{unassigned === 1 ? '' : 's'} not yet assigned.
            </strong>{' '}
            The timetable generator will not be able to include these subjects until they have a teacher.
          </span>
        </div>
      ) : null}

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Subject
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Teacher
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-24">
                Suggested
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-24">
                Actual
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-24">
                Status
              </th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {data.subjects.map((subj) => {
              const assigned = !!subj.allocation_id;
              const periodsDiff = assigned
                ? (subj.periods_per_week ?? 0) - subj.suggested_periods
                : 0;
              return (
                <tr
                  key={subj.subject_id}
                  className={cn(
                    'border-t border-line transition-colors duration-fast',
                    !assigned && 'bg-state-warn/3',
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: subj.color }}
                        aria-hidden
                      />
                      <span className="text-small text-ink font-medium">{subj.name}</span>
                      <span className="font-mono text-caption text-ink-muted">{subj.code}</span>
                      {subj.is_optional ? (
                        <StampBadge tone="neutral">optional</StampBadge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {canManage && assigned ? (
                      <AllocationTeacherPicker
                        value={subj.teacher_profile_id}
                        onChange={(profileId) => {
                          update.mutate(
                            { allocationId: subj.allocation_id!, teacherProfileId: profileId },
                            {
                              onSuccess: () => {
                                toast.success('Teacher updated', subj.name);
                                void refetch();
                              },
                              onError: (err) => toast.error('Update failed', err.message),
                            },
                          );
                        }}
                        disabled={yearLocked}
                        projectedAdditionalPeriods={subj.periods_per_week ?? undefined}
                      />
                    ) : canManage ? (
                      <AllocationTeacherPicker
                        value={null}
                        onChange={(profileId) => {
                          create.mutate(
                            {
                              streamId: data.stream.id,
                              subjectId: subj.subject_id,
                              teacherProfileId: profileId,
                              periodsPerWeek: subj.suggested_periods,
                            },
                            {
                              onSuccess: () => {
                                toast.success('Teacher assigned', subj.name);
                                void refetch();
                              },
                              onError: (err) => toast.error('Create failed', err.message),
                            },
                          );
                        }}
                        disabled={yearLocked}
                        projectedAdditionalPeriods={subj.suggested_periods}
                      />
                    ) : (
                      <span className="text-small text-ink">
                        {subj.teacher_name ?? '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink-muted">
                    {subj.suggested_periods}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {assigned && canManage ? (
                      <input
                        type="number"
                        min={1}
                        max={40}
                        value={subj.periods_per_week ?? ''}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n) && n >= 1 && n <= 40) {
                            update.mutate(
                              { allocationId: subj.allocation_id!, periodsPerWeek: n },
                              {
                                onSuccess: () => void refetch(),
                                onError: (err) => toast.error('Update failed', err.message),
                              },
                            );
                          }
                        }}
                        disabled={yearLocked}
                        className={cn(
                          'h-8 w-16 rounded-md border bg-paper-raised px-2 text-small text-right tabular-nums text-ink',
                          periodsDiff !== 0
                            ? 'border-state-warn'
                            : 'border-line-input',
                        )}
                      />
                    ) : assigned ? (
                      <span className="text-small tabular-nums text-ink">
                        {subj.periods_per_week ?? '—'}
                      </span>
                    ) : (
                      <span className="text-caption text-ink-muted tabular-nums">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {assigned ? (
                      <StampBadge tone="success">Assigned</StampBadge>
                    ) : (
                      <StampBadge tone="warning">Unassigned</StampBadge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {assigned && canManage ? (
                      <ContextMenu
                        trigger={
                          <IconButton aria-label="Actions" size="sm">
                            <DotsThreeVertical size={16} weight="bold" />
                          </IconButton>
                        }
                        items={[
                          {
                            label: 'Deactivate allocation',
                            destructive: true,
                            onSelect: () =>
                              setActive.mutate(
                                { allocationId: subj.allocation_id!, isActive: false },
                                {
                                  onSuccess: () => {
                                    toast.success('Deactivated', subj.name);
                                    void refetch();
                                  },
                                },
                              ),
                          },
                        ]}
                      />
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-8 text-caption text-ink-muted">
        {canManage
          ? "Assigning a teacher here creates an allocation. The suggested period count comes from the subject's grade assignment; you can override it."
          : 'This is a read-only view of your allocations in this stream. Contact an administrator to request changes.'}
      </div>

      <BulkAllocateDrawer
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        streamId={data.stream.id}
        onSaved={() => void refetch()}
      />
    </PageWrapper>
  );
}

function StatCard({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  tone?: 'neutral' | 'success' | 'warn' | 'danger';
}) {
  const toneCls =
    tone === 'success'
      ? 'text-state-ok'
      : tone === 'warn'
        ? 'text-state-warn'
        : tone === 'danger'
          ? 'text-state-danger'
          : 'text-ink';
  return (
    <div className="bg-paper-raised border border-line rounded-md p-4">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
        {label}
      </div>
      <div className={cn('text-h2 font-display tabular-nums', toneCls)}>{value}</div>
    </div>
  );
}