import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  UsersThreeIcon,
  HandHeartIcon,
  BriefcaseIcon,
  GraduationCapIcon,
} from '@phosphor-icons/react';
import { Button, Skeleton } from '@/foundation/design';
import { useCan } from '@/foundation/permissions';
import { supabase } from '@/lib/supabase';

export function PeopleAdminOverview() {
  const { allowed: canReadStudents } = useCan('people.student.read');
  const { allowed: canReadGuardians } = useCan('people.guardian.read');
  const { allowed: canReadStaff } = useCan('people.staff.read');

  const students = useQuery({
    queryKey: ['people', 'overview-students'],
    queryFn: async () => {
      const result = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .in('status', ['active', 'suspended']);
      if (result.error) throw new Error(result.error.message);
      return result.count ?? 0;
    },
    enabled: canReadStudents,
    staleTime: 60_000,
  });

  const guardians = useQuery({
    queryKey: ['people', 'overview-guardians'],
    queryFn: async () => {
      const result = await supabase
        .from('guardians')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null);
      if (result.error) throw new Error(result.error.message);
      return result.count ?? 0;
    },
    enabled: canReadGuardians,
    staleTime: 60_000,
  });

  const staff = useQuery<number>({
    queryKey: ['people', 'overview-staff'],
    queryFn: async () => {
      const result = await supabase.rpc('people_count_active_staff');
      if (result.error) throw new Error(result.error.message);
      if (
        typeof result.data !== 'number'
        || !Number.isSafeInteger(result.data)
        || result.data < 0
      ) {
        throw new Error('Active staff count returned an invalid value.');
      }
      return result.data;
    },
    enabled: canReadStaff,
    staleTime: 60_000,
  });

  const alumni = useQuery({
    queryKey: ['people', 'overview-alumni'],
    queryFn: async () => {
      const result = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .in('status', ['graduated', 'transferred', 'withdrawn', 'expelled']);
      if (result.error) throw new Error(result.error.message);
      return result.count ?? 0;
    },
    enabled: canReadStudents,
    staleTime: 60_000,
  });

  const cells = [
    ...(canReadStudents
      ? [
          {
            label: 'Students',
            value: students.data,
            loading: students.isLoading,
            error: students.error,
            retry: () => {
              void students.refetch();
            },
            href: '/people/students',
            icon: UsersThreeIcon,
          },
          {
            label: 'Alumni',
            value: alumni.data,
            loading: alumni.isLoading,
            error: alumni.error,
            retry: () => {
              void alumni.refetch();
            },
            href: '/people/alumni',
            icon: GraduationCapIcon,
          },
        ]
      : []),
    ...(canReadGuardians
      ? [
          {
            label: 'Guardians',
            value: guardians.data,
            loading: guardians.isLoading,
            error: guardians.error,
            retry: () => {
              void guardians.refetch();
            },
            href: '/people/guardians',
            icon: HandHeartIcon,
          },
        ]
      : []),
    ...(canReadStaff
      ? [
          {
            label: 'Staff',
            value: staff.data,
            loading: staff.isLoading,
            error: staff.error,
            retry: () => {
              void staff.refetch();
            },
            href: '/people/staff',
            icon: BriefcaseIcon,
          },
        ]
      : []),
  ];

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-h3 font-display text-ink">People</h2>
        <Link
          to="/people"
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Open People
          <ArrowRightIcon size={12} weight="bold" />
        </Link>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cells.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label}>
              {c.error ? (
                <div
                  role="alert"
                  className="h-full rounded-md border border-state-danger/30 bg-paper p-3"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                      {c.label}
                    </span>
                    <Icon size={14} className="text-ink-muted" />
                  </div>
                  <p className="text-caption text-state-danger">Could not load this count.</p>
                  <p className="mt-1 text-micro text-ink-muted">{c.error.message}</p>
                  <Button variant="ghost" size="sm" className="mt-2" onClick={c.retry}>
                    Retry
                  </Button>
                </div>
              ) : (
                <Link
                  to={c.href}
                  className="block h-full rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast press"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                      {c.label}
                    </span>
                    <Icon size={14} className="text-ink-muted" />
                  </div>
                  {c.loading ? (
                    <Skeleton className="h-7 w-16" />
                  ) : (
                    <div className="text-h2 font-display text-ink tabular-nums">{c.value ?? 0}</div>
                  )}
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
