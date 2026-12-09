import { Link } from 'react-router-dom';
import { ArrowRight, Users } from '@phosphor-icons/react';
import {
  PageHeader, Avatar, Skeleton, EmptyState, RuledRule,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useMyChildren } from '../../hooks';

export default function GuardianChildrenListPage() {
  const children = useMyChildren();

  return (
    <PageWrapper>
      <PageHeader
        title="Children's results"
        subtitle="Published exam results for each of your children"
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Results' },
        ]}
      />

      {children.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-md" />)}
        </div>
      ) : (children.data ?? []).length === 0 ? (
        <EmptyState
          title="No children linked"
          description="Contact your school office to link your login to your children's records."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {(children.data ?? []).map((c) => (
            <Link
              key={c.student_id}
              to={`/assessment/results/view/${c.student_id}`}
              className="flex items-center gap-3 rounded-md border border-line bg-paper-raised p-4 hover:bg-paper-sunk transition-colors duration-fast"
            >
              <Avatar name={c.full_name} seed={c.student_id} src={c.photo_url} size={44} />
              <div className="flex-1 min-w-0">
                <div className="text-small font-medium text-ink truncate">{c.full_name}</div>
                <div className="text-caption text-ink-muted">
                  {c.admission_number}
                  {c.grade_name ? ` · ${c.grade_name}${c.stream_name ? ` · ${c.stream_name}` : ''}` : ''}
                </div>
              </div>
              <ArrowRight size={14} className="text-ink-muted shrink-0" weight="bold" />
            </Link>
          ))}
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4 flex items-center gap-1.5">
        <Users size={12} />
        Only published results appear here.
      </p>
    </PageWrapper>
  );
}