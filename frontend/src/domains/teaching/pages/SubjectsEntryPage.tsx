import { lazy, Suspense } from 'react';
import { useCan } from '@/foundation/permissions';
import { Skeleton } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';

const AdminSubjectsListPage = lazy(() => import('./admin/SubjectsListPage'));
const SubjectCatalogPage = lazy(() => import('./shared/SubjectCatalogPage'));

/**
 * Role-dispatched entry point for /teaching/subjects.
 * Both pages are individually permission-gated by useCan at the call site.
 */
export default function SubjectsEntryPage() {
  const { allowed: canManage, loading } = useCan('teaching.subject.update');

  if (loading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }

  return (
    <Suspense
      fallback={
        <PageWrapper>
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-64 w-full" />
        </PageWrapper>
      }
    >
      {canManage ? <AdminSubjectsListPage /> : <SubjectCatalogPage />}
    </Suspense>
  );
}
