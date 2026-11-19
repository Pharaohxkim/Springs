// academic domain badges
import { Link } from 'react-router-dom';
import type { AcademicYearListItem, AcademicTermSummary, CurrentAcademicContext } from '../types';

export function YearBadge({ year }: { year: Pick<AcademicYearListItem, 'id' | 'name' | 'is_current' | 'locked_at'> }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs">
      <Link to={`/academic/years/${year.id}`} className="font-medium hover:underline">
        {year.name}
      </Link>
      {year.is_current ? <span className="opacity-70">· current</span> : null}
      {year.locked_at ? <span className="opacity-70">· locked</span> : null}
    </span>
  );
}

export function TermBadge({ term }: { term: Pick<AcademicTermSummary, 'id' | 'name' | 'sequence' | 'is_current' | 'closed_at'> }) {
  const status = term.closed_at ? 'closed' : term.is_current ? 'current' : null;
  return (
    <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs">
      <Link to={`/academic/terms/${term.id}`} className="font-medium hover:underline">
        {term.name}
      </Link>
      {status ? <span className="opacity-70">· {status}</span> : null}
    </span>
  );
}

export function CurrentStateIndicator({ context }: { context: CurrentAcademicContext }) {
  if (!context.year && !context.term) {
    return (
      <span className="text-xs opacity-70">
        No current academic year set.
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      {context.year ? (
        <span className="rounded-md border px-2 py-0.5 text-xs">
          <Link to={`/academic/years/${context.year.id}`} className="hover:underline">
            {context.year.name}
          </Link>
        </span>
      ) : null}
      {context.term ? (
        <span className="rounded-md border px-2 py-0.5 text-xs">
          <Link to={`/academic/terms/${context.term.id}`} className="hover:underline">
            {context.term.name}
          </Link>
        </span>
      ) : (
        <span className="text-xs opacity-70">No current term</span>
      )}
    </span>
  );
}