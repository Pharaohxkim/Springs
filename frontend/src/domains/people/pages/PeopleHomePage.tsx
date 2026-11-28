import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, GraduationCap, HandHeart, UsersThree } from '@phosphor-icons/react';
import { ErrorState, PageHeader, RuledRule, Skeleton } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { supabase } from '@/lib/supabase';

export default function PeopleHomePage() {
  const activeCount = useQuery({
    queryKey: ['people', 'students', 'count-active'],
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
      label: 'Active students',
      value: activeCount.data,
      loading: activeCount.isLoading,
      href: '/people/students',
      icon: UsersThree,
      description: 'View, search, edit',
      unavailable: activeCount.isError && activeCount.data === undefined,
    },
    {
      label: 'Guardians',
      value: guardiansCount.data,
      loading: guardiansCount.isLoading,
      href: '/people/guardians',
      icon: HandHeart,
      description: 'Parents and Contacts',
      unavailable: guardiansCount.isError && guardiansCount.data === undefined,
    },
    {
      label: 'Alumni',
      value: alumniCount.data,
      loading: alumniCount.isLoading,
      href: '/people/alumni',
      icon: GraduationCap,
      description: 'Graduated, transferred, withdrawn',
      unavailable: alumniCount.isError && alumniCount.data === undefined,
    },
  ];
  const countError =
    activeCount.error ?? alumniCount.error ?? guardiansCount.error ?? alertsCount.error;

  return (
    <PageWrapper>
      <PageHeader
        title="People"
        subtitle="Every student, guardian, and staff member in the school."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'People' }]}
      />

      {countError ? (
        <ErrorState
          title="Some people counts could not be loaded"
          message={countError.message || 'Check your connection and try again.'}
          onRetry={() => {
            void Promise.all([
              activeCount.refetch(),
              alumniCount.refetch(),
              guardiansCount.refetch(),
              alertsCount.refetch(),
            ]);
          }}
        />
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.href}
              className="bg-paper-raised border border-line rounded-md p-5 hover:bg-paper-sunk transition-colors duration-fast press flex flex-col gap-3"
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
              <ArrowRight size={14} className="text-ink-muted self-end" weight="bold" />
            </Link>
          );
        })}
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

      <section className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h4 font-display text-ink mb-3">Coming soon</h2>
        <p className="text-small text-ink-muted">
          Staff records (Part 2.3), Import wizard (Part 2.4), and Promotion planning (Part 2.5) land
          incrementally.
        </p>
      </section>

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Part 2.2 · Guardians & Links· Frozen when validation passes
      </p>
    </PageWrapper>
  );
}
