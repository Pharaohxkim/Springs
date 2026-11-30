import { Button, EmptyState, ErrorState, PageHeader, StampBadge, RuledRule, Toggle, Skeleton, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useGrades, useToggleGrade } from '../hooks';

export default function GradesPage() {
  const { data, isLoading, error, refetch } = useGrades();
  const toggle = useToggleGrade();
  const toast = useToast();
  const grades = data ?? [];
  const activeCount = grades.filter((grade) => grade.is_active).length;
  const streamCount = grades.reduce((total, grade) => total + grade.stream_count, 0);

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="Grade ladder"
        subtitle="Manage the seeded grade ladder and control where new streams can be created."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Grades' },
        ]}
      />

      {isLoading ? (
        <div role="status" aria-label="Loading grades" className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center justify-between gap-4 px-4 py-4 border-t border-line first:border-t-0">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-6 w-10" />
            </div>
          ))}
        </div>
      ) : error && grades.length === 0 ? (
        <ErrorState
          title="Couldn't load grades"
          message={error instanceof Error ? error.message : 'Check your connection and try again.'}
          onRetry={() => { void refetch(); }}
        />
      ) : grades.length === 0 ? (
        <EmptyState
          title="The grade ladder is empty"
          description="The school setup normally includes 12 seeded grades. Retry the request or contact an administrator if this continues."
          action={
            <Button variant="secondary" size="md" onClick={() => { void refetch(); }}>
              Try again
            </Button>
          }
        />
      ) : (
        <>
          {error ? (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-state-warn/30 bg-state-warn/5 px-4 py-3"
            >
              <p className="min-w-0 flex-1 text-small text-ink">
                Showing saved grades. The latest refresh failed: {error.message}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void refetch();
                }}
              >
                Retry
              </Button>
            </div>
          ) : null}

          <section aria-label="Grade summary" className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: 'Total grades', value: grades.length },
              { label: 'Active grades', value: activeCount },
              { label: 'Streams across grades', value: streamCount },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-line bg-paper-raised p-4"
              >
                <p className="text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">
                  {item.label}
                </p>
                <p className="mt-2 text-h3 font-display tabular-nums text-ink">{item.value}</p>
              </div>
            ))}
          </section>

          <p className="mb-3 text-caption text-ink-muted">
            Inactive grades remain visible, but new streams cannot be created in them.
          </p>
          <div className="overflow-hidden rounded-md border border-line bg-paper-raised">
            <ul aria-label="Grades">
              {grades.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 transition-colors duration-fast first:border-t-0 hover:bg-paper-sunk/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-6 shrink-0 text-right text-caption tabular-nums text-ink-muted">
                      {g.sequence}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-small font-medium text-ink">{g.name}</span>
                      <span className="mt-0.5 block text-caption text-ink-muted">
                        {g.stream_count} stream{g.stream_count === 1 ? '' : 's'}
                      </span>
                    </span>
                    <StampBadge tone={g.is_active ? 'success' : 'draft'}>
                      {g.is_active ? 'active' : 'inactive'}
                    </StampBadge>
                  </div>
                  <Can permission="academic.stream.manage">
                    <Toggle
                      checked={g.is_active}
                      disabled={toggle.isPending}
                      onCheckedChange={(isActive: boolean) => {
                        toggle.mutate(
                          { gradeId: g.id, isActive },
                          {
                            onSuccess: () => {
                              toast.success(
                                isActive ? 'Grade activated' : 'Grade deactivated',
                                g.name,
                              );
                            },
                            onError: (err) => {
                              toast.error('Could not update grade', err.message);
                            },
                          },
                        );
                      }}
                      aria-label={`${g.is_active ? 'Deactivate' : 'Activate'} ${g.name}`}
                    />
                  </Can>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {!isLoading && !error && grades.length > 0 ? (
        <>
          <RuledRule className="mt-6" />
          <p className="mt-4 text-caption text-ink-muted">
            {grades.length} grades · {activeCount} active
          </p>
        </>
      ) : null}
    </PageWrapper>
  );
}