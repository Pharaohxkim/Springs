import { useState } from 'react';
import { DotsThreeVertical, WarningCircle, UserSwitch, Check } from '@phosphor-icons/react';
import { IconButton, ContextMenu, StampBadge, useToast, cn } from '@/foundation/design';
import { useDeleteSubstitute } from '../../hooks';
import type { SubstituteItem } from '../../types';

export interface SubstituteRowProps {
  substitute: SubstituteItem;
}

function statusBadge(s: SubstituteItem): { tone: 'success' | 'warning' | 'draft' | 'danger'; label: string } {
  if (s.is_active) return { tone: 'success', label: 'Active' };
  if (s.is_upcoming) return { tone: 'warning', label: 'Upcoming' };
  return { tone: 'draft', label: 'Past' };
}

export function SubstituteRow({ substitute }: SubstituteRowProps) {
  const toast = useToast();
  const del = useDeleteSubstitute();
  const [confirming, setConfirming] = useState(false);
  const status = statusBadge(substitute);

  const handleDelete = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    del.mutate(substitute.id, {
      onSuccess: () => toast.success('Substitute removed'),
      onError: (err) => toast.error('Could not delete', err.message),
    });
  };

  return (
    <tr className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast group">
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
            style={{ backgroundColor: substitute.subject_color }}
            aria-hidden
          />
          <div className="min-w-0">
            <div className="text-small text-ink">{substitute.subject_name}</div>
            <div className="text-caption text-ink-muted">
              {substitute.grade_name} · {substitute.stream_name}
            </div>
          </div>
        </div>
      </td>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <UserSwitch size={12} weight="bold" className="text-ink-muted shrink-0" />
          <span className="text-small text-ink">{substitute.substitute_name}</span>
        </div>
        <div className="text-caption text-ink-muted mt-0.5">
          for {substitute.primary_teacher_name}
        </div>
      </td>
      <td className="px-4 py-2.5 text-caption tabular-nums text-ink-muted">
        {substitute.from_date}
        {substitute.from_date !== substitute.to_date ? ` → ${substitute.to_date}` : ''}
      </td>
      <td className="px-4 py-2.5">
        {substitute.skip_periods.length > 0 ? (
          <span className="text-caption text-ink-muted font-mono">
            skips: {substitute.skip_periods.join(', ')}
          </span>
        ) : (
          <span className="text-caption text-ink-muted">full coverage</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        <StampBadge tone={status.tone}>{status.label}</StampBadge>
      </td>
      <td className="px-4 py-2.5 text-right">
        <ContextMenu
          trigger={
            <IconButton aria-label="Actions" size="sm">
              <DotsThreeVertical size={16} weight="bold" />
            </IconButton>
          }
          items={[
            ...(confirming
              ? []
              : [{ label: 'Remove substitute', destructive: true, onSelect: handleDelete }]),
            ...(confirming
              ? [
                  { label: 'Confirm removal', destructive: true, onSelect: handleDelete },
                  { label: 'Cancel', onSelect: () => setConfirming(false) },
                ]
              : []),
          ]}
        />
      </td>
    </tr>
  );
}