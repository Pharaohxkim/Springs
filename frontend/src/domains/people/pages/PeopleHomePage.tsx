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
import { supabase } from '@/lib/supabase';
import * as staffApi from '../api/staff';

export default function PeopleHomePage() {
  const { allowed: canReadStaff } = useCan('people.staff.read');

  const currentStudentsCount = useQuery({
    queryKey: ['people', 'students', 'count-current'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .in('status', ['active', 'suspended']);
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60_000,
  });

  const alumniCount = useQuery({
    queryKey: ['people', 'alumni', 'count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .in('status', ['graduated', 'transferred', 'withdrawn', 'expelled']);
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60_000,
  });

  const guardiansCount = useQuery({
    queryKey: ['people', 'guardians', 'count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('guardians')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null);
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60_000,
  });

  const staffCount = useQuery({
    queryKey: ['people', 'staff', 'count-active'],
    queryFn: () => staffApi.listStaff({ active: true, limit: 1, offset: 0 }),
    enabled: canReadStaff,
    staleTime: 60_000,
  });

  const alertsCount = useQuery({
    queryKey: ['people', 'students', 'count-alerts'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('medical_alert', true)
        .in('status', ['active', 'suspended']);
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60_000,
  });

  const cards = [
    {
      label: 'Current students',
      value: currentStudentsCount.data,
      loading: currentStudentsCount.isLoading,
      href: '/people/students',
      icon: UsersThreeIcon,
      description: 'Active and suspended',
      unavailable: currentStudentsCount.isError && currentStudentsCount.data === undefined,
    },
    {
      label: 'Guardians',
      value: guardiansCount.data,
      loading: guardiansCount.isLoading,
      href: '/people/guardians',
      icon: HandHeartIcon,
      description: 'Parents and Contacts',
      unavailable: guardiansCount.isError && guardiansCount.data === undefined,
    },
    {
      label: 'Staff',
      value: staffCount.data?.total,
      loading: staffCount.isLoading,
      href: '/people/staff',
      icon: BriefcaseIcon,
      description: 'Employment records',
      unavailable: staffCount.isError && staffCount.data === undefined,
    },
    {
      label: 'Alumni',
      value: alumniCount.data,
      loading: alumniCount.isLoading,
      href: '/people/alumni',
      icon: GraduationCapIcon,
      description: 'Graduated, transferred, withdrawn',
      unavailable: alumniCount.isError && alumniCount.data === undefined,
    },
  ];
  const countError =
    currentStudentsCount.error ??
    alumniCount.error ??
    guardiansCount.error ??
    (canReadStaff ? staffCount.error : null) ??
    alertsCount.error;

  return (
    <PageWrapper>
      <PageHeader
        title="People"
        subtitle="Every student, guardian, and staff member in the school."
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
              currentStudentsCount.refetch(),
              alumniCount.refetch(),
              guardiansCount.refetch(),
              ...(canReadStaff ? [staffCount.refetch()] : []),
              alertsCount.refetch(),
            ]);
          }}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-3 mb-8 sm:gap-4 xl:grid-cols-5">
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
          return c.label === 'Staff' ? (
            <Can key={c.label} permission="people.staff.read">
              {card}
            </Can>
          ) : (
            card
          );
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

      {alertsCount.data && alertsCount.data > 0 ? (
        <div className="bg-state-warn/5 border border-state-warn/30 rounded-md p-4 mb-8 flex items-start gap-3">
          <div className="flex-1">
            <strong className="text-small font-medium text-ink">Medical alerts</strong>
            <p className="text-caption text-ink-muted mt-0.5">
              {alertsCount.data} active student{alertsCount.data === 1 ? '' : 's'} with a medical
              alert flag. Ensure class teachers are aware.
            </p>
          </div>
          <Link
            to="/people/students?alert=1"
            className="text-caption text-petrol hover:underline whitespace-nowrap"
          >
            View
          </Link>
        </div>
      ) : null}

    </PageWrapper>
  );
}
