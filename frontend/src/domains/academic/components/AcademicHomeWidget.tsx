// the academics detail widget
import { Link } from 'react-router-dom';
import { useCurrentAcademicContext } from '../hooks';
import { formatAcademicDateRange } from '../formatters';
import { Button, Skeleton } from '@/foundation/design';
import { useCan } from '@/foundation/permissions';

export function AcademicHomeWidget() {
  const { year, term, isReady, isLoading, error, refetch } = useCurrentAcademicContext();
  const { allowed: canReadYears } = useCan('academic.year.read');

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-md border border-state-danger/30 bg-paper-raised p-4"
      >
        <p className="text-small font-medium text-state-danger">
          Academic context could not be loaded.
        </p>
        <p className="mt-1 text-caption text-ink-muted">{error.message}</p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => {
            void refetch();
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-line bg-paper-raised p-4">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
        Academic
      </div>
      {isLoading ? (
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
      ) : isReady && year && term ? (
        <>
          <div className="mt-1 text-h3 font-display text-ink">{term.name}</div>
          <div className="text-small text-ink-muted">{year.name}</div>
          <div className="mt-1 text-caption text-ink-muted">
            {formatAcademicDateRange(term.start_date, term.end_date)}
          </div>
        </>
      ) : (
        <div className="mt-1 text-small text-ink">
          No current {year ? 'term' : 'year'} set.
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-3 text-small">
        {canReadYears ? (
          <Link to="/academic" className="text-petrol hover:underline">
            Academic overview
          </Link>
        ) : null}
        <Link to="/academic/calendar" className="text-petrol hover:underline">
          Calendar
        </Link>
      </div>
    </div>
  );
}