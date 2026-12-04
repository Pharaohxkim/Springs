import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  ArrowsLeftRightIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  HandHeartIcon,
  PlusIcon,
  UploadSimpleIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react';
import { ErrorState, PageHeader, Skeleton } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { Can, useCan } from '@/foundation/permissions';
import { useMyScope } from '@/foundation/session/useMyScope';
import * as staffApi from '../api/staff';
import { listAlumni, getStudentOverviewCounts } from '../api/students';
import { listGuardians } from '../api/guardians';

export default function PeopleHomePage() {
  const { allowed: canReadStudents } = useCan('people.student.read');
  const { allowed: canReadStudentProfiles } = useCan('people.student.profile.read');
  const { allowed: canReadGuardians } = useCan('people.guardian.read');
  const { allowed: canReadStaff } = useCan('people.staff.read');
  const { scope, isLoading: scopeLoading, error: scopeError, refetch: refetchScope } = useMyScope();
  const scopeUnavailable = !scopeLoading && scope === null;

  const currentStudentsCount = useQuery({
    queryKey: ['people', 'students', 'count-current', scope?.stream_ids, scope?.student_ids],
    queryFn: getStudentOverviewCounts,
    enabled: canReadStudents && scope !== null,
    staleTime: 60_000,
  });

  const alumniCount = useQuery({
    queryKey: ['people', 'alumni', 'count', scope?.stream_ids, scope?.student_ids],
    queryFn: () => listAlumni({ limit: 1, offset: 0 }),
    enabled: canReadStudentProfiles && scope !== null,
    staleTime: 60_000,
  });

  const guardiansCount = useQuery({
    queryKey: ['people', 'guardians', 'count', scope?.stream_ids, scope?.student_ids],
    queryFn: () => listGuardians({ limit: 1, offset: 0 }),
    enabled: canReadGuardians && scope !== null,
    staleTime: 60_000,
  });

  const staffCount = useQuery({
    queryKey: ['people', 'staff', 'count-active', scope?.staff_record_id, scope?.role_labels],
    queryFn: () => staffApi.listStaff({ active: true, limit: 1, offset: 0 }),
    enabled: canReadStaff && scope !== null,
    staleTime: 60_000,
  });

  const cards = [
    ...(canReadStudents
      ? [
          {
            label: 'Current students',
            value:
              (currentStudentsCount.data?.active ?? 0) +
              (currentStudentsCount.data?.suspended ?? 0),
            loading: scopeLoading || currentStudentsCount.isLoading,
            href: '/people/students',
            icon: UsersThreeIcon,
            description: 'Active and suspended in your scope',
            unavailable: scopeUnavailable || currentStudentsCount.isError,
          },
          ...(canReadStudentProfiles
            ? [
                {
                  label: 'Alumni',
                  value: alumniCount.data?.total,
                  loading: scopeLoading || alumniCount.isLoading,
                  href: '/people/alumni',
                  icon: GraduationCapIcon,
                  description: 'Former students in your scope',
                  unavailable: scopeUnavailable || alumniCount.isError,
                },
              ]
            : []),
        ]
      : []),
    ...(canReadGuardians
      ? [
          {
            label: 'Guardians',
            value: guardiansCount.data?.total,
            loading: scopeLoading || guardiansCount.isLoading,
            href: '/people/guardians',
            icon: HandHeartIcon,
            description: 'Guardians in your scope',
            unavailable: scopeUnavailable || guardiansCount.isError,
          },
        ]
      : []),
    ...(canReadStaff
      ? [
          {
            label: 'Staff',
            value: staffCount.data?.total,
            loading: scopeLoading || staffCount.isLoading,
            href: '/people/staff',
            icon: BriefcaseIcon,
            description: 'Employment records you can access',
            unavailable: scopeUnavailable || staffCount.isError,
          },
        ]
      : []),
  ];
  const countError =
    scopeError ??
    (canReadStudents ? currentStudentsCount.error : null) ??
    (canReadStudentProfiles ? alumniCount.error : null) ??
    (canReadGuardians ? guardiansCount.error : null) ??
    (canReadStaff ? staffCount.error : null) ??
    null;

  return (
    <PageWrapper>
      <PageHeader
        title="People"
        subtitle={
          scope?.is_scoped
            ? 'Records within your assigned role scope.'
            : 'Records available to your permissions.'
        }
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'People' }]}
        actions={
          <>
            <Can permission="people.student.import">
              <Link
                to="/people/students/import"
                className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-line bg-paper-raised px-3 text-small font-medium text-ink transition-colors duration-fast hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <UploadSimpleIcon size={16} weight="bold" />
                Import students
              </Link>
            </Can>
            <Can permission="people.student.create">
              <Link
                to="/people/students/new"
                className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-petrol px-3 text-small font-medium text-ink-inverse shadow-elev1 transition-colors duration-fast hover:bg-petrol-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <PlusIcon size={16} weight="bold" />
                Add student
              </Link>
            </Can>
          </>
        }
      />

      {countError ? (
        <ErrorState
          title="Some people counts could not be loaded"
          message={countError.message || 'Check your connection and try again.'}
          onRetry={() => {
            void Promise.all([
              ...(canReadStudents ? [currentStudentsCount.refetch()] : []),
              ...(canReadStudentProfiles ? [alumniCount.refetch()] : []),
              ...(canReadGuardians ? [guardiansCount.refetch()] : []),
              ...(canReadStaff ? [staffCount.refetch()] : []),
              refetchScope(),
            ]);
          }}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-3 mb-8 sm:gap-4 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          const card = (
            <Link
              key={c.label}
              to={c.href}
              className="flex min-w-0 flex-col gap-2 rounded-md border border-line bg-paper-raised p-4 transition-colors duration-fast press hover:bg-paper-sunk sm:gap-3 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  {c.label}
                </span>
                <Icon size={18} className="text-ink-muted" />
              </div>
              {c.loading ? (
                <Skeleton className="h-10 w-24" />
              ) : c.unavailable ? (
                <div className="text-small text-state-danger">Unavailable</div>
              ) : (
                <div className="text-h1 font-display text-ink tabular-nums">{c.value ?? 0}</div>
              )}
              <div className="text-caption text-ink-muted">{c.description}</div>
              <ArrowRightIcon size={14} className="text-ink-muted self-end" weight="bold" />
            </Link>
          );
          return card;
        })}
        <Can permission="academic.promotion.plan">
          <Link
            to="/people/promotions"
            className="bg-paper-raised border border-line rounded-md p-5 hover:bg-paper-sunk transition-colors duration-fast press flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Promotions
              </span>
              <ArrowsLeftRightIcon size={18} className="text-ink-muted" />
            </div>
            <div className="text-h1 font-display text-ink">→</div>
            <div className="text-caption text-ink-muted">
              Move students to the next academic year
            </div>
            <ArrowRightIcon size={14} className="text-ink-muted self-end" weight="bold" />
          </Link>
        </Can>
      </div>
    </PageWrapper>
  );
}
