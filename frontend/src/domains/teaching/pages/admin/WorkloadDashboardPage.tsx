import { useNavigate } from 'react-router-dom';
import { ArrowsDownUp } from '@phosphor-icons/react';
import { PageHeader, Button, EmptyState } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useTeacherWorkload } from '../../hooks';
import { WorkloadSummaryCards } from '../../components/workload/WorkloadSummaryCards';
import { WorkloadTable } from '../../components/workload/WorkloadTable';

export default function WorkloadDashboardPage() {
  const nav = useNavigate();
  const { data, isLoading, error, refetch } = useTeacherWorkload();
  const teachers = data ?? [];

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Workload"
        subtitle="Period loads across all teaching staff for the current year."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Workload' },
        ]}
        actions={
          <Button variant="secondary" size="md" onClick={() => void refetch()}>
            <ArrowsDownUp size={16} weight="bold" />
            Refresh
          </Button>
        }
      />

      {error ? (
        <EmptyState
          title="Could not load workload"
          description={error.message}
        />
      ) : (
        <>
          <WorkloadSummaryCards teachers={teachers} loading={isLoading} />
          <WorkloadTable
            teachers={teachers}
            loading={isLoading}
            onOpenTeacher={(profileId) =>
              nav(`/teaching/allocations/teacher/${profileId}`)
            }
          />
        </>
      )}
    </PageWrapper>
  );
}