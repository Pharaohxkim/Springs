import { lazy, Suspense } from 'react';
import { useCan } from '@/foundation/permissions';
import { Skeleton } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';

const AllocationsListPage = lazy(() => import('./admin/AllocationsListPage'));
const MyAllocationsPage = lazy(() => import('./shared/MyAllocationsPage'));

export default function AllocationsEntryPage() {
  const { allowed: canManage, loading } = useCan('teaching.allocation.manage');

  if (loading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }

  return (
    <Suspense
      fallback={
        <PageWrapper size="full">
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-64 w-full" />
        </PageWrapper>
      }
    >
      {canManage ? <AllocationsListPage /> : <MyAllocationsPage />}
    </Suspense>
  );
}