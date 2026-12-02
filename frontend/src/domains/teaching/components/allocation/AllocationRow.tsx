import { useState } from 'react';
import { ArrowsClockwise, DotsThreeVertical, UserSwitch, WarningCircle } from '@phosphor-icons/react';
import { IconButton, ContextMenu, StampBadge, cn, useToast } from '@/foundation/design';
import { AllocationTeacherPicker } from './AllocationTeacherPicker';
import { useUpdateAllocation, useSetAllocationActive } from '../../hooks';
import type { AllocationRow as AllocationRowData } from '../../types';

export interface AllocationRowProps {
  allocation: AllocationRowData;
  editable: boolean;
  onOpenDetail: () => void;
  onChanged: () => void;
}

export function AllocationRow({
  allocation,
  editable,
  onOpenDetail,
  onChanged,
}: AllocationRowProps) {
  const toast = useToast();
  const update = useUpdateAllocation();
  const setActive = useSetAllocationActive();
  const [editingPeriods, setEditingPeriods] = useState(false);
  const [periods, setPeriods] = useState(String(allocation.periods_per_week));

  const commitPeriods = () => {
    const n = Number(periods);
    if (!Number.isFinite(n) || n < 1 || n > 40) {
      toast.error('Invalid periods', 'Enter 1–40.');
      return;
    }
    if (n === allocation.periods_per_week) {
      setEditingPeriods(false);
      return;
    }
    update.mutate(
      { allocationId: allocation.id, periodsPerWeek: n },
      {
        onSuccess: () => {
          toast.success('Periods updated', `${allocation.subject_name} → ${n}`);
          setEditingPeriods(false);
          onChanged();
        },
        onError: (err) => toast.error('Update failed', err.message),
      },
    );
  };

  return (
    <tr className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast group">
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
            style={{ backgroundColor: allocation.subject_color }}
            aria-hidden
          />
          <span className="text-small text-ink">{allocation.subject_name}</span>
          <span className="font-mono text-caption text-ink-muted">{allocation.subject_code}</span>
          {allocation.has_active_substitute ? (
            <span title="Substitute active" className="text-state-warn">
              <UserSwitch size={12} weight="bold" />
            </span>
          ) : null}
        </div>
      </td>
      <td className="px-4 py-2.5">
        {editable ? (
          <AllocationTeacherPicker
            value={allocation.teacher_profile_id}
            onChange={(profileId) => {
              update.mutate(
                { allocationId: allocation.id, teacherProfileId: profileId },
                {
                  onSuccess: () => {
                    toast.success('Teacher updated', allocation.subject_name);
                    onChanged();
                  },
                  onError: (err) => toast.error('Update failed', err.message),
                },
              );
            }}
            projectedAdditionalPeriods={allocation.periods_per_week}
          />
        ) : (
          <span className="text-small text-ink">
            {allocation.teacher_name}
            <span className="text-caption text-ink-muted ml-1.5">· {allocation.teacher_position}</span>
          </span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">
        {editable && editingPeriods ? (
          <input
            autoFocus
            type="number"
            min={1}
            max={40}
            value={periods}
            onChange={(e) => setPeriods(e.target.value)}
            onBlur={commitPeriods}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPeriods();
              if (e.key === 'Escape') {
                setPeriods(String(allocation.periods_per_week));
                setEditingPeriods(false);
              }
            }}
            className="h-7 w-14 rounded-md border border-petrol bg-paper-raised px-1.5 text-small tabular-nums text-right text-ink"
          />
        ) : (
          <button
            type="button"
            onClick={() => editable && setEditingPeriods(true)}
            disabled={!editable}
            className={cn(
              'text-small tabular-nums text-ink px-1.5 rounded-sm transition-colors duration-fast',
              editable && 'hover:bg-paper-sunk cursor-text',
            )}
          >
            {allocation.periods_per_week}
          </button>
        )}
      </td>
      <td className="px-4 py-2.5 text-right">
        {allocation.is_active ? (
          <StampBadge tone="success">Active</StampBadge>
        ) : (
          <StampBadge tone="draft">Inactive</StampBadge>
        )}
      </td>
      <td className="px-4 py-2.5 text-right">
        <ContextMenu
          trigger={
            <IconButton aria-label="Actions" size="sm">
              <DotsThreeVertical size={16} weight="bold" />
            </IconButton>
          }
          items={[
            { label: 'View detail', onSelect: onOpenDetail },
            ...(editable
              ? [
                  {
                    label: allocation.is_active ? 'Deactivate' : 'Reactivate',
                    destructive: allocation.is_active,
                    onSelect: () =>
                      setActive.mutate(
                        { allocationId: allocation.id, isActive: !allocation.is_active },
                        {
                          onSuccess: () => {
                            toast.success(
                              allocation.is_active ? 'Deactivated' : 'Reactivated',
                              allocation.subject_name,
                            );
                            onChanged();
                          },
                        },
                      ),
                  },
                ]
              : []),
          ]}
        />
      </td>
    </tr>
  );
}