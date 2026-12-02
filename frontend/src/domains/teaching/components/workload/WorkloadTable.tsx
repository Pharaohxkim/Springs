import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CaretDown, CaretUp, ArrowSquareOut, WarningCircle,
} from '@phosphor-icons/react';
import { Skeleton, EmptyState, StampBadge, cn } from '@/foundation/design';
import { WorkloadPill } from '../allocation/WorkloadPill';
import type { TeacherWorkloadItem } from '../../types';

type SortKey = 'name' | 'periods' | 'streams' | 'subjects' | 'position';
type SortDir = 'asc' | 'desc';

export interface WorkloadTableProps {
  teachers: TeacherWorkloadItem[];
  loading: boolean;
  onOpenTeacher: (profileId: string) => void;
}

export function WorkloadTable({ teachers, loading, onOpenTeacher }: WorkloadTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('periods');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [search, setSearch] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const sorted = useMemo(() => {
    let filtered = teachers;
    if (search.trim()) {
      const l = search.toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.full_name.toLowerCase().includes(l) ||
          t.position.toLowerCase().includes(l) ||
          (t.department ?? '').toLowerCase().includes(l) ||
          t.employee_number.toLowerCase().includes(l),
      );
    }
    if (onlyFlagged) {
      filtered = filtered.filter((t) => t.total_periods < 12 || t.total_periods > 30);
    }
    const arr = [...filtered];
    arr.sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      switch (sortKey) {
        case 'name':
          return a.full_name.localeCompare(b.full_name) * dir;
        case 'position':
          return a.position.localeCompare(b.position) * dir;
        case 'periods':
          return (a.total_periods - b.total_periods) * dir;
        case 'streams':
          return (a.stream_count - b.stream_count) * dir;
        case 'subjects':
          return (a.subject_count - b.subject_count) * dir;
      }
      return 0;
    });
    return arr;
  }, [teachers, search, sortKey, sortDir, onlyFlagged]);

  const onSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  if (loading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <div className="bg-paper-sunk h-10" />
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="px-4 py-3 border-t border-line flex items-center gap-4">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-16 ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  if (teachers.length === 0) {
    return (
      <EmptyState
        title="No teachers"
        description="No active staff with teaching roles are found."
      />
    );
  }

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sortKey !== k) return null;
    return sortDir === 'asc' ? (
      <CaretUp size={10} weight="bold" className="inline ml-1" />
    ) : (
      <CaretDown size={10} weight="bold" className="inline ml-1" />
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, position, or employee #"
          className="h-9 w-72 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
        />
        <button
          type="button"
          onClick={() => setOnlyFlagged((v) => !v)}
          className={cn(
            'rounded-md border px-2 py-1.5 text-caption transition-colors duration-fast press whitespace-nowrap',
            onlyFlagged
              ? 'border-state-warn/40 bg-state-warn/10 text-state-warn font-medium'
              : 'border-line text-ink-muted hover:text-ink',
          )}
        >
          Only flagged
        </button>
      </div>

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              <th
                onClick={() => onSort('name')}
                className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium cursor-pointer select-none hover:text-ink"
              >
                Teacher <SortIcon k="name" />
              </th>
              <th
                onClick={() => onSort('position')}
                className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium cursor-pointer select-none hidden md:table-cell hover:text-ink"
              >
                Position <SortIcon k="position" />
              </th>
              <th
                onClick={() => onSort('periods')}
                className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium cursor-pointer select-none text-right hover:text-ink"
              >
                Periods <SortIcon k="periods" />
              </th>
              <th
                onClick={() => onSort('streams')}
                className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium cursor-pointer select-none text-right hidden lg:table-cell hover:text-ink"
              >
                Streams <SortIcon k="streams" />
              </th>
              <th
                onClick={() => onSort('subjects')}
                className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium cursor-pointer select-none text-right hidden lg:table-cell hover:text-ink"
              >
                Subjects <SortIcon k="subjects" />
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium hidden xl:table-cell">
                Class teacher of
              </th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => {
              const flagged = t.total_periods < 12 || t.total_periods > 30;
              return (
                <tr
                  key={t.profile_id}
                  onClick={() => onOpenTeacher(t.profile_id)}
                  className={cn(
                    'border-t border-line transition-colors duration-fast cursor-pointer',
                    flagged ? 'hover:bg-state-warn/5' : 'hover:bg-paper-sunk/40',
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div>
                        <div className="text-small text-ink">{t.full_name}</div>
                        <div className="text-caption text-ink-muted font-mono tabular-nums">
                          {t.employee_number}
                        </div>
                      </div>
                      {flagged ? (
                        <WarningCircle size={14} weight="fill" className="text-state-warn shrink-0" />
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-caption text-ink-muted hidden md:table-cell">
                    {t.position}
                    {t.department ? ` · ${t.department}` : ''}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <WorkloadPill periods={t.total_periods} />
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink hidden lg:table-cell">
                    {t.stream_count}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink hidden lg:table-cell">
                    {t.subject_count}
                  </td>
                  <td className="px-4 py-3 text-caption text-ink-muted hidden xl:table-cell">
                    {t.class_teacher_of.length === 0 ? (
                      <span className="opacity-60">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {t.class_teacher_of.slice(0, 2).map((c) => (
                          <StampBadge key={c.stream_id} tone="neutral">
                            {c.stream_name}
                          </StampBadge>
                        ))}
                        {t.class_teacher_of.length > 2 ? (
                          <span className="text-caption">+{t.class_teacher_of.length - 2}</span>
                        ) : null}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <ArrowSquareOut size={14} className="text-ink-muted" weight="bold" />
                  </td>
                </tr>
              );
            })}
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-small text-ink-muted">
                  No teachers match your filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="text-caption text-ink-muted">
        {sorted.length} of {teachers.length} teacher{teachers.length === 1 ? '' : 's'} shown
      </div>
    </div>
  );
}