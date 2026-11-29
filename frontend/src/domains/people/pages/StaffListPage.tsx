import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Users, ArrowDown, MagnifyingGlass } from '@phosphor-icons/react';
import {
  PageHeader, Button, EmptyState, Skeleton, Select,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import {
  PageWrapper, useMediaQuery, useKeyboardShortcuts, MobileFAB,
} from '@/domains/_shared/ui';
import { useStaffInfinite, useStaffDepartments } from '../hooks';
import type { StaffFilters } from '../hooks/staff';
import type { StaffListItem } from '../types';
import { StaffRow } from '../components/StaffRow';
import { StaffPreview } from '../components/StaffPreview';
import { StaffStatusBadge } from '../components/StaffStatusBadge';
import { EMPLOYMENT_TYPE_LABELS } from '../constants';

export default function StaffListPage() {
  const nav = useNavigate();
  const splitView = useMediaQuery('(min-width: 1024px)');

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [activeOnly, setActiveOnly] = useState(true);

  const departments = useStaffDepartments();

  const filters: StaffFilters = {
    search,
    department: department || null,
    active: activeOnly,
  };
  const query = useStaffInfinite(filters);
  const items = useMemo(
    () => (query.data?.pages ?? []).flatMap((p) => p.items),
    [query.data],
  );
  const total = query.data?.pages[0]?.total ?? 0;

  const [previewId, setPreviewId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({
    n: () => nav('/people/staff/new'),
    '/': (e) => {
      e.preventDefault();
      searchRef.current?.focus();
    },
    Escape: () => setPreviewId(null),
  });

  useEffect(() => {
    if (splitView && items.length > 0 && !previewId) {
      setPreviewId(items[0].id);
    }
  }, [splitView, items, previewId]);

  const activate = (s: StaffListItem) => {
    if (splitView) setPreviewId(s.id);
    else nav(`/people/staff/${s.id}`);
  };

  const headerBlock = (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-h2 font-display text-ink flex-1 min-w-0">
          Staff
          {total > 0 ? (
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
              {total}
            </span>
          ) : null}
        </h1>
        <Can permission="people.staff.create">
          <Button
            variant="primary"
            size="sm"
            onClick={() => nav('/people/staff/new')}
            className="hidden lg:inline-flex"
          >
            <Plus size={16} weight="bold" />
            New staff
          </Button>
        </Can>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <MagnifyingGlass
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
            aria-hidden
          />
          <input
            ref={searchRef}
            placeholder="Search name, employee #, position…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border border-line-input bg-paper-raised pl-9 pr-3 text-small text-ink"
          />
        </div>
        <div className="w-44">
          <Select
            value={department}
            onValueChange={setDepartment}
            options={[
              { value: '', label: 'All departments' },
              ...(departments.data ?? []).map((d) => ({ value: d, label: d })),
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => setActiveOnly((v) => !v)}
          className={`rounded-md border px-2 py-1.5 text-caption transition-colors duration-fast press whitespace-nowrap ${
            !activeOnly
              ? 'border-petrol/40 bg-petrol/10 text-ink font-medium'
              : 'border-line text-ink-muted hover:text-ink'
          }`}
        >
          Include exited
        </button>
      </div>
    </>
  );

  const listContent = (
    <>
      {query.isLoading ? (
        <div className="flex flex-col gap-1 p-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="h-9 w-9 rounded-full shrink-0" />
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="p-8">
          <EmptyState
            title={
              search || department || !activeOnly
                ? 'No staff match your filters'
                : 'No staff records yet'
            }
            description={
              search || department || !activeOnly
                ? 'Try clearing the filters.'
                : 'Add a staff record for an existing user.'
            }
            action={
              !search && !department && activeOnly ? (
                <Can permission="people.staff.create">
                  <Button variant="primary" size="md" onClick={() => nav('/people/staff/new')}>
                    <Plus size={16} weight="bold" />
                    New staff
                  </Button>
                </Can>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 p-2">
          {items.map((s) => (
            <StaffRow
              key={s.id}
              staff={s}
              active={previewId === s.id}
              onActivate={() => activate(s)}
            />
          ))}
          {query.hasNextPage ? (
            <div className="flex justify-center py-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                <ArrowDown size={14} weight="bold" />
                Load more
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </>
  );

  if (splitView) {
    return (
      <div className="grid grid-cols-[420px_1fr] h-[calc(100vh-56px)]">
        <aside className="flex flex-col min-h-0 border-r border-line bg-paper">
          <div className="shrink-0 border-b border-line px-4 py-3">{headerBlock}</div>
          <div className="flex-1 min-h-0 overflow-y-auto">{listContent}</div>
        </aside>
        <section className="overflow-y-auto bg-paper">
          {previewId ? (
            <div className="px-8 py-8 max-w-2xl">
              <StaffPreview staffId={previewId} />
            </div>
          ) : items.length === 0 && !query.isLoading ? (
            <div className="h-full flex items-center justify-center p-12">
              <div className="max-w-sm text-center">
                <Users size={48} className="text-ink-faint mx-auto mb-3" />
                <h2 className="text-h3 font-display text-ink mb-1">No staff selected</h2>
                <p className="text-small text-ink-muted">
                  Select a row on the left to preview.
                </p>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12">
              <Users size={48} className="text-ink-faint mb-3" />
              <h2 className="text-h3 font-display text-ink mb-1">
                {total} staff record{total === 1 ? '' : 's'}
              </h2>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Staff"
        subtitle="Employment records for teachers, administrators, and support staff."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Staff' },
        ]}
      />

      <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 bg-paper border-b border-line mb-4">
        {headerBlock}
      </div>

      {query.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No staff records yet"
          description="Add a staff record for an existing user."
          action={
            <Can permission="people.staff.create">
              <Button variant="primary" size="md" onClick={() => nav('/people/staff/new')}>
                <Plus size={16} weight="bold" />
                New staff
              </Button>
            </Can>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => nav(`/people/staff/${s.id}`)}
                className="w-full bg-paper-raised border border-line rounded-md p-4 text-left press"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-small font-medium text-ink truncate">{s.full_name}</div>
                    <div className="text-caption text-ink-muted mt-0.5">
                      {s.position}
                      {s.department ? ` · ${s.department}` : ''}
                    </div>
                    <div className="text-caption text-ink-muted tabular-nums mt-0.5 font-mono">
                      {s.employee_number}
                    </div>
                  </div>
                  <StaffStatusBadge isActive={s.is_active} />
                </div>
              </button>
            </li>
          ))}
          {query.hasNextPage ? (
            <li className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                Load more
              </Button>
            </li>
          ) : null}
        </ul>
      )}

      <Can permission="people.staff.create">
        <MobileFAB
          onClick={() => nav('/people/staff/new')}
          icon={<Plus size={22} weight="bold" />}
          label="New staff"
        />
      </Can>
    </PageWrapper>
  );
}