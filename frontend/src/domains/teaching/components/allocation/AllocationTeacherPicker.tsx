import { useMemo, useState } from 'react';
import { CaretDown, Check, MagnifyingGlass } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import { useEligibleTeachers } from '../../hooks';
import { WorkloadPill } from './WorkloadPill';

export interface AllocationTeacherPickerProps {
  value: string | null;
  onChange: (profileId: string) => void;
  disabled?: boolean;
  /** Additional periods that would be added if this pick is committed — used to
   *  show projected load in the picker. */
  projectedAdditionalPeriods?: number;
  className?: string;
}

export function AllocationTeacherPicker({
  value,
  onChange,
  disabled,
  projectedAdditionalPeriods = 0,
  className,
}: AllocationTeacherPickerProps) {
  const teachers = useEligibleTeachers();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const list = teachers.data ?? [];
    if (!search.trim()) return list;
    const l = search.toLowerCase();
    return list.filter(
      (t) =>
        t.full_name.toLowerCase().includes(l) ||
        t.position.toLowerCase().includes(l) ||
        (t.department ?? '').toLowerCase().includes(l),
    );
  }, [teachers.data, search]);

  const current = (teachers.data ?? []).find((t) => t.profile_id === value);

  return (
    <div className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled || teachers.isLoading}
        className={cn(
          'w-full flex items-center justify-between gap-2 h-9 rounded-md border px-2.5 text-left text-small transition-colors duration-fast press',
          disabled
            ? 'border-line bg-paper-sunk text-ink-muted cursor-not-allowed'
            : 'border-line-input bg-paper-raised text-ink hover:border-line-strong',
        )}
      >
        <span className="truncate">
          {teachers.isLoading
            ? 'Loading…'
            : current
              ? current.full_name
              : 'Select teacher'}
        </span>
        <CaretDown size={12} weight="bold" className="text-ink-muted shrink-0" />
      </button>

      {open ? (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute z-30 mt-1 w-[340px] max-w-full rounded-md border border-line bg-paper-raised shadow-elev2 overflow-hidden">
            <div className="p-2 border-b border-line">
              <div className="relative">
                <MagnifyingGlass
                  size={14}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search teachers…"
                  className="h-8 w-full rounded-md border border-line-input bg-paper-raised pl-8 pr-2 text-small text-ink"
                />
              </div>
            </div>
            <ul className="max-h-[320px] overflow-y-auto">
              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-caption text-ink-muted">
                  No eligible teachers match
                </li>
              ) : (
                filtered.map((t) => {
                  const selected = t.profile_id === value;
                  const projected = t.periods_loaded + projectedAdditionalPeriods;
                  return (
                    <li key={t.profile_id}>
                      <button
                        type="button"
                        onClick={() => {
                          onChange(t.profile_id);
                          setOpen(false);
                          setSearch('');
                        }}
                        className={cn(
                          'w-full flex items-center gap-2 px-3 py-2 text-left transition-colors duration-fast hover:bg-paper-sunk',
                          selected && 'bg-petrol/10',
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-small font-medium text-ink truncate">
                              {t.full_name}
                            </span>
                            {selected ? (
                              <Check size={12} weight="bold" className="text-petrol shrink-0" />
                            ) : null}
                          </div>
                          <div className="text-caption text-ink-muted truncate">
                            {t.position}
                            {t.department ? ` · ${t.department}` : ''}
                          </div>
                        </div>
                        <WorkloadPill periods={projected} />
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}