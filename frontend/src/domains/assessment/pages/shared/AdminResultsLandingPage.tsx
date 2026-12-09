import { Link } from 'react-router-dom';
import { ArrowRight, Users } from '@phosphor-icons/react';
import { PageHeader, EmptyState } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';

export default function AdminResultsLandingPage() {
  return (
    <PageWrapper>
      <PageHeader
        title="Results"
        subtitle="View any student's published report cards"
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Results' },
        ]}
      />

      <div className="flex flex-col gap-4">
        <Link
          to="/people/students"
          className="flex items-center gap-3 rounded-md border border-line bg-paper-raised p-4 hover:bg-paper-sunk transition-colors duration-fast"
        >
          <Users size={20} className="text-petrol shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-small font-medium text-ink">Browse students</div>
            <div className="text-caption text-ink-muted">
              Open any student to see their report cards tab
            </div>
          </div>
          <ArrowRight size={14} className="text-ink-muted shrink-0" weight="bold" />
        </Link>

        <EmptyState
          title="Results are per-student"
          description="To view a student's report cards, open their profile from the People domain. Every published exam appears in their Report Cards section."
        />
      </div>
    </PageWrapper>
  );
}