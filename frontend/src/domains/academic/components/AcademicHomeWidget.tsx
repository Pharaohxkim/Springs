// the academics detail widget
import { Link } from 'react-router-dom';
import { useCurrentAcademicContext } from '../hooks';
import { formatAcademicDateRange } from '../formatters';

export function AcademicHomeWidget() {
  const { year, term, isReady, isLoading } = useCurrentAcademicContext();

  return (
    <div className="rounded-md border p-4">
      <div className="text-xs font-medium opacity-70">Academic</div>
      {isLoading ? (
        <div className="mt-1 text-sm opacity-70">Loading…</div>
      ) : isReady && year && term ? (
        <>
          <div className="mt-1 text-lg font-semibold">{term.name}</div>
          <div className="text-sm opacity-70">{year.name}</div>
          <div className="mt-1 text-xs opacity-70">
            {formatAcademicDateRange(term.start_date, term.end_date)}
          </div>
        </>
      ) : (
        <div className="mt-1 text-sm">
          No current {year ? 'term' : 'year'} set.
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <Link to="/academic" className="underline">Academic</Link>
        <Link to="/academic/calendar" className="underline">Calendar</Link>
      </div>
    </div>
  );
}