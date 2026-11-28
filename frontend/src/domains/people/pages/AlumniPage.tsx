import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCapIcon } from '@phosphor-icons/react';
import {
  cn,
  listRowFeedback,
  PageHeader,
  Select,
  Avatar,
  EmptyState,
  ErrorState,
  RuledRule,
  Skeleton,
  Button,
} from '@/foundation/design';
import { PageWrapper, SearchInput } from '@/domains/_shared/ui';
import { useAlumniInfinite } from '../hooks';
import { StudentStatusBadge } from '../components/StudentStatusBadge';

export default function AlumniPage() {
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [exitYear, setExitYear] = useState('');
  const query = useAlumniInfinite({
    search,
    exit_year: exitYear ? Number(exitYear) : null,
  });

  const items = useMemo(() => (query.data?.pages ?? []).flatMap((p) => p.items), [query.data]);
  const total = query.data?.pages[0]?.total ?? 0;
  const queryErrorMessage =
    query.error instanceof Error && query.error.message
      ? query.error.message
      : 'Check your connection and try again.';
  const retryQuery = () => {
    void query.refetch();
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear - i);

  return (
    <PageWrapper>
      <PageHeader
        title="Alumni"
        subtitle="Students who have graduated, transferred, or withdrawn."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Alumni' },
        ]}
      />

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or admission…" />
        <div className="w-40">
          <Select
            value={exitYear}
            onValueChange={setExitYear}
            options={[
              { value: '', label: 'All years' },
              ...years.map((y) => ({ value: String(y), label: String(y) })),
            ]}
          />
        </div>
      </div>

      {query.isLoading ? (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 px-4 py-3 border-t border-line first:border-t-0"
            >
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError && !query.data ? (
        <ErrorState title="Couldn't load alumni" message={queryErrorMessage} onRetry={retryQuery} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No alumni records"
          description={
            search || exitYear
              ? 'No one matches the current filters.'
              : 'Students appear here when they graduate, transfer, or withdraw.'
          }
        />
      ) : (
        <>
          <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
            <table className="w-full hidden md:table">
              <thead>
                <tr className="bg-paper-sunk text-left">
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Name
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Admission
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Last grade
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Exited
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Reason
                  </th>
                  <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => {
                      nav(`/people/students/${a.id}`);
                    }}
                    className={cn(
                      'list-row cursor-pointer border-t border-line',
                      listRowFeedback(),
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={a.full_name} seed={a.id} src={a.photo_url} size={32} />
                        <Link
                          to={`/people/students/${a.id}`}
                          onClick={(event) => {
                            event.stopPropagation();
                          }}
                          className="press rounded-sm text-small text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                        >
                          {a.full_name}
                        </Link>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-caption tabular-nums text-ink-muted">
                      {a.admission_number}
                    </td>
                    <td className="px-4 py-3 text-small text-ink">{a.last_grade_name ?? '—'}</td>
                    <td className="px-4 py-3 text-caption tabular-nums text-ink-muted">
                      {new Date(a.exited_on).toLocaleDateString('en-GB')}
                    </td>
                    <td className="px-4 py-3 text-caption text-ink-muted max-w-xs truncate">
                      {a.exit_reason ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StudentStatusBadge status={a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="md:hidden">
              {items.map((a) => (
                <li key={a.id} className="list-row border-t border-line first:border-t-0">
                  <button
                    type="button"
                    onClick={() => {
                      nav(`/people/students/${a.id}`);
                    }}
                    className={cn(
                      'press w-full flex items-start gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
                      listRowFeedback(),
                    )}
                  >
                    <Avatar name={a.full_name} seed={a.id} src={a.photo_url} size={32} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-small font-medium text-ink truncate">
                          {a.full_name}
                        </span>
                        <StudentStatusBadge status={a.status} />
                      </div>
                      <div className="text-caption text-ink-muted tabular-nums mt-0.5">
                        {a.admission_number} · exited{' '}
                        {new Date(a.exited_on).toLocaleDateString('en-GB')}
                      </div>
                      {a.exit_reason ? (
                        <div className="text-caption text-ink-muted mt-0.5">{a.exit_reason}</div>
                      ) : null}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {query.hasNextPage ? (
            <div className="flex justify-center mt-4">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  void query.fetchNextPage();
                }}
                loading={query.isFetchingNextPage}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4 flex items-center gap-1.5">
        <GraduationCapIcon size={14} />
        {items.length} of {total} alumni shown
      </p>
    </PageWrapper>
  );
}
