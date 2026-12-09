import { lazy, Suspense } from 'react';
import { useMyScope } from '@/foundation/session/useMyScope';
import { Skeleton } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';

const StudentResultsListPage = lazy(() => import('./shared/StudentResultsListPage'));
const GuardianChildrenListPage = lazy(() => import('./shared/GuardianChildrenListPage'));
const AdminResultsLandingPage = lazy(() => import('./shared/AdminResultsLandingPage'));

export default function ResultsEntryPage() {
  const { scope, isLoading } = useMyScope();

  if (isLoading || !scope) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }

  const roles = (scope.role_labels ?? []).map((r) => r.toLowerCase());
  const isGuardian = roles.some((r) => r.includes('guardian'));
  const isStudent = roles.some((r) => r.includes('student'));

  return (
    <Suspense
      fallback={
        <PageWrapper>
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-64 w-full" />
        </PageWrapper>
      }
    >
      {isStudent ? (
        <StudentResultsListPage />
      ) : isGuardian ? (
        <GuardianChildrenListPage />
      ) : (
        <AdminResultsLandingPage />
      )}
    </Suspense>
  );
}