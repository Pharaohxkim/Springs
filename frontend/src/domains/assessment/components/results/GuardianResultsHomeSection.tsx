import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { Avatar, Skeleton } from '@/foundation/design';
import { useMyChildren } from '../../hooks';

export function GuardianResultsHomeSection() {
  const children = useMyChildren();

  if (children.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if ((children.data ?? []).length === 0) return null;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-h3 font-display text-ink">Children's results</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {children.data!.length} child{children.data!.length === 1 ? '' : 'ren'} linked
          </p>
        </div>
        <Link
          to="/assessment/results"
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Open all
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <ul className="flex flex-col gap-2">
        {children.data!.slice(0, 3).map((c) => (
          <li key={c.student_id}>
            <Link
              to={`/assessment/results/view/${c.student_id}`}
              className="flex items-center gap-2 rounded-md border border-line bg-paper p-2 hover:bg-paper-sunk transition-colors duration-fast"
            >
              <Avatar name={c.full_name} seed={c.student_id} src={c.photo_url} size={28} />
              <div className="flex-1 min-w-0">
                <div className="text-caption font-medium text-ink truncate">{c.full_name}</div>
                <div className="text-caption text-ink-muted truncate">
                  {c.grade_name ?? ''}{c.stream_name ? ` · ${c.stream_name}` : ''}
                </div>
              </div>
              <ArrowRight size={12} className="text-ink-muted shrink-0" />
            </Link>
          </li>
        ))}
        {children.data!.length > 3 ? (
          <li className="text-caption text-ink-muted pt-1">
            +{children.data!.length - 3} more
          </li>
        ) : null}
      </ul>
    </div>
  );
}