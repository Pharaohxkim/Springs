import { Button, EmptyState, ErrorState, PageHeader, StampBadge, RuledRule, Toggle, Skeleton, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper } from '@/domains/_shared/ui';
import { useGrades, useToggleGrade } from '../hooks';

export default function GradesPage() {
  const { data, isLoading, error, refetch } = useGrades();
  const toggle = useToggleGrade();
  const toast = useToast();
  const grades = data ?? [];

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="Grade ladder"
        subtitle="CBC structure. Seeded, not editable. Toggling a grade prevents new streams in it."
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
      ) : error ? (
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
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <ul>
            {grades.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line first:border-t-0 hover:bg-paper-sunk/40 transition-colors duration-fast">
                <div className="flex items-center gap-3">
                  <span className="text-caption text-ink-muted tabular-nums w-6 text-right">
                    {g.sequence}
                  </span>
                  <span className="text-small font-medium text-ink">{g.name}</span>
                  <StampBadge tone="draft">
                    {g.stream_count} stream{g.stream_count === 1 ? '' : 's'}
                  </StampBadge>
                </div>
                <Can permission="academic.stream.manage">
                  <Toggle
                    checked={g.is_active}
                    disabled={toggle.isPending}
                    onCheckedChange={(v: boolean) =>
                      toggle.mutate(
                        { gradeId: g.id, isActive: v },
                        { onError: (err) => toast.error('Could not update grade', err.message) },
                      )
                    }
                    aria-label={`Toggle ${g.name}`}
                  />
                </Can>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isLoading && !error && grades.length > 0 ? (
        <>
          <RuledRule className="mt-6" />
          <p className="text-caption text-ink-muted mt-4">
            {grades.length} grades · {grades.filter((g) => g.is_active).length} active
          </p>
        </>
      ) : null}
    </PageWrapper>
  );
}