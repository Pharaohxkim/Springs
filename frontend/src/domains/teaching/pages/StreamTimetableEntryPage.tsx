import { lazy, Suspense } from 'react';
import { useCan } from '@/foundation/permissions';
import { Skeleton } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';

const AdminEditor = lazy(() => import('./admin/StreamTimetableEditorPage'));
const ReadOnlyView = lazy(() => import('./shared/StreamTimetableViewPage'));

export default function StreamTimetableEntryPage() {
  const { allowed: canAmend, loading } = useCan('teaching.timetable.amend');

  if (loading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }

  return (
    <Suspense fallback={
      <PageWrapper size="full">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    }>
      {canAmend ? <AdminEditor /> : <ReadOnlyView />}
    </Suspense>
  );
}