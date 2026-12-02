import { useMemo, useState } from 'react';
import { Plus, UserSwitch } from '@phosphor-icons/react';
import {
  PageHeader, Button, Select, EmptyState, Skeleton, StampBadge, cn,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useSubstitutes } from '../../hooks';
import { SubstituteRow } from '../../components/substitute/SubstituteRow';

type Filter = 'all' | 'active' | 'upcoming' | 'past';

export default function SubstitutesPage() {
  const [filter, setFilter] = useState<Filter>('active');
  const substitutes = useSubstitutes({});

  const items = substitutes.data ?? [];

  const counts = useMemo(() => ({
    all: items.length,
    active: items.filter((s) => s.is_active).length,
    upcoming: items.filter((s) => s.is_upcoming).length,
    past: items.filter((s) => s.is_past).length,
  }), [items]);

  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'active') return items.filter((s) => s.is_active);
    if (filter === 'upcoming') return items.filter((s) => s.is_upcoming);
    return items.filter((s) => s.is_past);
  }, [items, filter]);

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Substitutes"
        subtitle="Track absences and covering teachers across the school."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Substitutes' },
        ]}
      />

      <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
        <div className="flex items-center rounded-md border border-line overflow-hidden">
          {(
            [
              ['active', `Active (${counts.active})`],
              ['upcoming', `Upcoming (${counts.upcoming})`],
              ['past', `Past (${counts.past})`],
              ['all', `All (${counts.all})`],
            ] as Array<[Filter, string]>
          ).map(([key, label], i) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                'px-3 py-1.5 text-small transition-colors duration-fast press',
                i > 0 && 'border-l border-line',
                filter === key
                  ? 'bg-petrol/10 text-ink font-medium'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {substitutes.isLoading ? (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-4 py-3 border-t border-line first:border-t-0 flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24 ml-auto" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            filter === 'active'
              ? 'No active substitutes'
              : filter === 'upcoming'
                ? 'No upcoming substitutes'
                : filter === 'past'
                  ? 'No past substitutes'
                  : 'No substitutes yet'
          }
          description="Substitutes are created from an allocation's detail drawer or the stream editor."
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Class
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Substitute
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-56">
                  Dates
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-40">
                  Coverage
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-24">
                  Status
                </th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <SubstituteRow key={s.id} substitute={s} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageWrapper>
  );
}