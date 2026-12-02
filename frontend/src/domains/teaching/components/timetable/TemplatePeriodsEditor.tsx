import { useState } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import { Button, useToast, cn } from '@/foundation/design';
import { DAY_LABELS, DAY_SHORT } from '../../constants';
import { useSetPeriod, useDeletePeriod } from '../../hooks';
import type { TimetableTemplateDetail } from '../../types';

export interface TemplatePeriodsEditorProps {
  template: TimetableTemplateDetail;
  readonly?: boolean;
}

const EDITABLE_DAYS = [1, 2, 3, 4, 5, 6, 7];

export function TemplatePeriodsEditor({ template, readonly }: TemplatePeriodsEditorProps) {
  const toast = useToast();
  const setPeriod = useSetPeriod();
  const deletePeriod = useDeletePeriod();
  const [activeDay, setActiveDay] = useState<number>(1);

  const dayPeriods = template.periods
    .filter((p) => p.day_of_week === activeDay)
    .sort((a, b) => a.index - b.index);

  const nextIndex = dayPeriods.length === 0 ? 1 : Math.max(...dayPeriods.map((p) => p.index)) + 1;

  const addPeriod = () => {
    if (nextIndex > 20) {
      toast.error('Maximum 20 periods per day');
      return;
    }
    setPeriod.mutate(
      {
        templateId: template.id,
        day: activeDay,
        index: nextIndex,
        patch: {
          name: `Period ${nextIndex}`,
          start_time: '08:00',
          end_time: '08:40',
          is_break: false,
        },
      },
      {
        onSuccess: () => toast.success('Period added'),
        onError: (err) => toast.error('Could not add', err.message),
      },
    );
  };

  const updatePeriod = (index: number, patch: Partial<{ name: string; start_time: string; end_time: string; is_break: boolean }>) => {
    const existing = dayPeriods.find((p) => p.index === index);
    if (!existing) return;
    setPeriod.mutate(
      {
        templateId: template.id,
        day: activeDay,
        index,
        patch: {
          name: patch.name ?? existing.name,
          start_time: patch.start_time ?? existing.start_time,
          end_time: patch.end_time ?? existing.end_time,
          is_break: patch.is_break ?? existing.is_break,
        },
      },
      { onError: (err) => toast.error('Update failed', err.message) },
    );
  };

  const removePeriod = (index: number) => {
    if (!confirm(`Remove period ${index} on ${DAY_LABELS[activeDay]}?`)) return;
    deletePeriod.mutate(
      { templateId: template.id, day: activeDay, index },
      {
        onSuccess: () => toast.success('Period removed'),
        onError: (err) => toast.error('Could not remove', err.message),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-1 border-b border-line flex-wrap">
        {EDITABLE_DAYS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setActiveDay(d)}
            className={cn(
              'px-3 py-2 text-small transition-colors duration-fast press',
              activeDay === d
                ? 'text-ink border-b-2 border-petrol -mb-px font-medium'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            {DAY_SHORT[d]}
          </button>
        ))}
      </div>

      {dayPeriods.length === 0 ? (
        <p className="text-small text-ink-muted">
          No periods defined for {DAY_LABELS[activeDay]}.
        </p>
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-10">#</th>
                <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Name</th>
                <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-28">Start</th>
                <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-28">End</th>
                <th className="px-3 py-2 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-20">Break</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {dayPeriods.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-3 py-2 text-small tabular-nums text-ink-muted">{p.index}</td>
                  <td className="px-3 py-2">
                    <input
                      value={p.name}
                      disabled={readonly}
                      onChange={(e) => {
                        // Local debounce not required — commit on blur
                      }}
                      onBlur={(e) => {
                        if (e.target.value !== p.name) updatePeriod(p.index, { name: e.target.value });
                      }}
                      className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small text-ink"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="time"
                      value={p.start_time.slice(0, 5)}
                      disabled={readonly}
                      onChange={(e) => updatePeriod(p.index, { start_time: e.target.value })}
                      className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small tabular-nums text-ink"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="time"
                      value={p.end_time.slice(0, 5)}
                      disabled={readonly}
                      onChange={(e) => updatePeriod(p.index, { end_time: e.target.value })}
                      className="h-8 w-full rounded-md border border-line-input bg-paper-raised px-2 text-small tabular-nums text-ink"
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={p.is_break}
                      disabled={readonly}
                      onChange={(e) => updatePeriod(p.index, { is_break: e.target.checked })}
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    {!readonly ? (
                      <button
                        type="button"
                        onClick={() => removePeriod(p.index)}
                        className="text-ink-muted hover:text-state-danger transition-colors duration-fast"
                        aria-label={`Remove period ${p.index}`}
                      >
                        <Trash size={14} weight="bold" />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!readonly ? (
        <div>
          <Button variant="secondary" size="md" onClick={addPeriod}>
            <Plus size={14} weight="bold" />
            Add period to {DAY_LABELS[activeDay]}
          </Button>
        </div>
      ) : null}
    </div>
  );
}