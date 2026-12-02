import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Skeleton } from '@/foundation/design';
import { useMyScope } from '@/foundation/session/useMyScope';
import { listStudents } from '../api/students';

export function PeopleHomeWidget() {
  const { scope, isLoading: scopeLoading, error: scopeError, refetch: refetchScope } = useMyScope();
  const students = useQuery({
    queryKey: ['people', 'home-widget', scope?.stream_ids, scope?.student_ids],
    queryFn: () => listStudents({ limit: 1, include_exited: false }),
    enabled: scope !== null,
    staleTime: 60_000,
  });

  if (scopeLoading || (scope && students.isLoading)) {
    return (
      <div className="rounded-md border border-line bg-paper-raised p-4">
        <Skeleton className="h-3 w-24 mb-3" />
        <Skeleton className="h-8 w-16 mb-2" />
        <Skeleton className="h-4 w-40" />
      </div>
    );
  }

  if (scopeError || students.error || !scope) {
    const errorMessage =
      scopeError?.message ?? students.error?.message ?? 'Your role scope is unavailable.';
    return (
      <div role="alert" className="rounded-md border border-state-danger/30 bg-paper-raised p-4">
        <div className="text-small font-medium text-ink">People summary unavailable</div>
        <p className="mt-1 text-caption text-ink-muted">{errorMessage}</p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => {
            void Promise.all([refetchScope(), students.refetch()]);
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  const roleLabels = scope.role_labels.join(' ').toLowerCase();
  const hasAssignedStudents = scope.student_ids.length > 0 || scope.stream_ids.length > 0;
  const hasNoAssignments = scope.is_scoped && !hasAssignedStudents;
  const countLabel = hasNoAssignments
    ? roleLabels.includes('guardian')
      ? 'no linked students yet'
      : roleLabels.includes('student')
        ? 'student profile not linked yet'
        : 'no student assignments yet'
    : scope.is_self_only
      ? roleLabels.includes('guardian')
        ? 'linked students'
        : 'your student profile'
      : scope.subject_ids.length > 0
        ? 'students in your allocated streams'
        : scope.stream_ids.length > 0
          ? 'students in your streams'
          : scope.is_scoped
            ? 'students assigned to you'
            : 'active students';

  return (
    <div className="rounded-md border border-line bg-paper-raised p-4">
      <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
        People
      </div>
      <div className="mt-1 text-h2 font-display text-ink tabular-nums">
        {hasNoAssignments ? '—' : (students.data?.total ?? 0)}
      </div>
      <div className="text-caption text-ink-muted">{countLabel}</div>
      <div className="mt-3 flex flex-wrap gap-3 text-small">
        <Link to="/people/students" className="text-petrol hover:underline">
          Students
        </Link>
        {!roleLabels.includes('student') ? (
          <Link to="/people/alumni" className="text-petrol hover:underline">
            Alumni
          </Link>
        ) : null}
      </div>
    </div>
  );
}
