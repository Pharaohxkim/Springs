import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, UsersThree, ArrowDown } from '@phosphor-icons/react';
import {
  cn,
  listRowFeedback,
  PageHeader,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  Select,
  RoleNote,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, SearchInput, useMediaQuery, useKeyboardShortcuts, MobileFAB } from '@/domains/_shared/ui';
import { useGuardiansInfinite } from '../hooks';
import type { GuardianFilters } from '../hooks/guardians';
import type { GuardianListItem } from '../types';
import { GuardianRow } from '../components/GuardianRow';
import { GuardianPreview } from '../components/GuardianPreview';

export default function GuardianListPage() {
  const nav = useNavigate();
  const splitView = useMediaQuery('(min-width: 1024px)');

  const [search, setSearch] = useState('');
  const [hasFilter, setHasFilter] = useState<'all' | 'with' | 'without'>('all');

  const filters: GuardianFilters = {
    search,
    has_students: hasFilter === 'all' ? null : hasFilter === 'with',
  };

  const query = useGuardiansInfinite(filters);
  const items = useMemo(() => (query.data?.pages ?? []).flatMap((p) => p.items), [query.data]);
  const total = query.data?.pages[0]?.total ?? 0;
  const firstGuardian = items[0];
  const hasActiveFilters = search.trim() !== '' || hasFilter !== 'all';

  const [previewId, setPreviewId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({
    n: () => nav('/people/guardians/new'),
    '/': (e) => {
      e.preventDefault();
      searchRef.current?.focus();
    },
    Escape: () => setPreviewId(null),
  });

  useEffect(() => {
    if (splitView && firstGuardian && !previewId) {
      setPreviewId(firstGuardian.id);
    }
  }, [splitView, firstGuardian, previewId]);

  const retryQuery = () => {
    void query.refetch();
  };
  const queryErrorMessage =
    query.error instanceof Error && query.error.message
      ? query.error.message
      : 'Check your connection and try again.';
  const clearFilters = () => {
    setSearch('');
    setHasFilter('all');
  };

  const activateGuardian = (g: GuardianListItem) => {
    if (splitView) setPreviewId(g.id);
    else nav(`/people/guardians/${g.id}`);
  };

  const headerBlock = (
    <>
      {splitView ? (
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-h2 font-display text-ink flex-1 min-w-0">
            Guardians
            {total > 0 ? (
              <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
                {total}
              </span>
            ) : null}
          </h1>
          <Can permission="people.guardian.create">
            <Button
              variant="primary"
              size="sm"
              onClick={() => nav('/people/guardians/new')}
              className="hidden lg:inline-flex"
            >
              <Plus size={16} weight="bold" />
              New guardian
            </Button>
          </Can>
        </div>
      ) : null}
      <RoleNote entity="guardians" />
      <div className={`${splitView ? 'mt-3' : 'mt-0'} flex flex-wrap items-center gap-2`}>
        <SearchInput
          inputRef={searchRef}
          value={search}
          onChange={setSearch}
          placeholder="Search name, phone, email…"
          className="flex-1 min-w-[200px]"
        />
        <div className="w-44">
          <Select
            value={hasFilter}
            onValueChange={(v) => setHasFilter(v as typeof hasFilter)}
            options={[
              { value: 'all', label: 'All guardians' },
              { value: 'with', label: 'With linked students' },
              { value: 'without', label: 'Without students' },
            ]}
          />
        </div>
      </div>
    </>
  );

  const listContent = (
    <>
      {query.isLoading && !query.data ? (
        <div className="flex flex-col gap-1 p-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="h-9 w-9 rounded-full shrink-0" />
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError && !query.data ? (
        <div className="p-4">
          <ErrorState
            title="Couldn't load guardians"
            message={queryErrorMessage}
            onRetry={retryQuery}
          />
        </div>
      ) : items.length === 0 ? (
        <div className="p-8">
          <EmptyState
            title={hasActiveFilters ? 'No guardians match your filters' : 'No guardians yet'}
            description={
              hasActiveFilters
                ? 'Try a different name or clear the filter.'
                : 'Guardians are usually added from a student detail page.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="md" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Can permission="people.guardian.create">
                  <Button variant="primary" size="md" onClick={() => nav('/people/guardians/new')}>
                    <Plus size={16} weight="bold" />
                    New guardian
                  </Button>
                </Can>
              )
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 p-2">
          {items.map((g) => (
            <GuardianRow
              key={g.id}
              guardian={g}
              active={previewId === g.id}
              onActivate={() => activateGuardian(g)}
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
          {query.isError && !query.data ? (
            <div className="h-full flex items-center justify-center p-12 text-center">
              <p className="text-small text-ink-muted">
                Guardian records could not be loaded. Retry from the list panel.
              </p>
            </div>
          ) : previewId ? (
            <div className="px-8 py-8 max-w-2xl">
              <GuardianPreview guardianId={previewId} />
            </div>
          ) : items.length === 0 && !query.isLoading ? (
            <div className="h-full flex items-center justify-center p-12">
              <div className="max-w-sm text-center">
                <UsersThree size={48} className="text-ink-faint mx-auto mb-3" />
                <h2 className="text-h3 font-display text-ink mb-1">No guardian selected</h2>
                <p className="text-small text-ink-muted">
                  Select a guardian on the left to preview their linked students.
                </p>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12">
              <UsersThree size={48} className="text-ink-faint mb-3" />
              <h2 className="text-h3 font-display text-ink mb-1">
                {total} guardian{total === 1 ? '' : 's'}
              </h2>
              <p className="text-small text-ink-muted text-center max-w-sm">
                Pick a row to preview.
              </p>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <PageWrapper>
      <PageHeader
        title="Guardians"
        subtitle="Parents, guardians, and sponsors linked to students."
        compactOnMobile
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Guardians' },
        ]}
      />

      <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 bg-paper border-b border-line mb-4">
        {headerBlock}
      </div>

      {query.isLoading && !query.data ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : query.isError && !query.data ? (
        <ErrorState
          title="Couldn't load guardians"
          message={queryErrorMessage}
          onRetry={retryQuery}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No guardians match your filters' : 'No guardians yet'}
          description={
            hasActiveFilters
              ? 'Try a different name or clear the filter.'
              : 'Add the first guardian or link from a student detail page.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="md" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Can permission="people.guardian.create">
                <Button variant="primary" size="md" onClick={() => nav('/people/guardians/new')}>
                  <Plus size={16} weight="bold" />
                  New guardian
                </Button>
              </Can>
            )
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => nav(`/people/guardians/${g.id}`)}
                className={cn(
                  'press min-h-11 w-full rounded-md border border-line bg-paper-raised p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
                  listRowFeedback(),
                )}
              >
                <div className="text-small font-medium text-ink truncate">{g.full_name}</div>
                <div className="text-caption text-ink-muted tabular-nums mt-0.5">
                  {g.primary_phone}
                </div>
                <div className="text-caption text-ink-muted mt-1">
                  {g.linked_students_count} student{g.linked_students_count === 1 ? '' : 's'} linked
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

      <Can permission="people.guardian.create">
        <MobileFAB
          onClick={() => nav('/people/guardians/new')}
          icon={<Plus size={22} weight="bold" />}
          label="New guardian"
        />
      </Can>
    </PageWrapper>
  );
}
