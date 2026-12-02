import { Link } from 'react-router-dom';
import { BookOpen, GridFour, Users, ChartBar, UserSwitch, Calendar } from '@phosphor-icons/react';
import { useCan } from '@/foundation/permissions';
import { useSubjects, useAllocations, useSubstitutes, useTeacherWorkload } from '../../hooks';
import { useCurrentAcademicContext } from '@/domains/academic';

export function TeachingAdminHomeSection() {
  const { allowed: canReadTimetable } = useCan('teaching.timetable.read');
  const current = useCurrentAcademicContext();
  const subjects = useSubjects({ include_inactive: false });
  const allocations = useAllocations({
    year_id: current.year?.id ?? null,
    active: true,
  });
  const substitutes = useSubstitutes({ active_only: true });
  const workload = useTeacherWorkload();

  const subjectCount = subjects.data?.length ?? 0;
  const allocationCount = allocations.data?.total ?? 0;
  const activeSubstitutes = substitutes.data?.length ?? 0;
  const overLoaded = (workload.data ?? []).filter((t) => t.total_periods > 30).length;

  const actions = [
    {
      label: 'Subjects',
      description: 'Catalog and grade assignments',
      href: '/teaching/subjects',
      icon: BookOpen,
      tone: 'petrol' as const,
    },
    {
      label: 'Grade matrix',
      description: 'Curriculum at a glance',
      href: '/teaching/subjects/matrix',
      icon: GridFour,
      tone: 'brass' as const,
    },
    {
      label: 'Allocations',
      description: 'Teachers · streams · subjects',
      href: '/teaching/allocations',
      icon: Users,
      tone: 'info' as const,
    },
    {
      label: 'Workload',
      description: 'Period loads across staff',
      href: '/teaching/workload',
      icon: ChartBar,
      tone: 'ok' as const,
    },
    {
      label: 'Substitutes',
      description: 'Cover for absences',
      href: '/teaching/substitutes',
      icon: UserSwitch,
      tone: 'warn' as const,
    },
    ...(canReadTimetable
      ? [
          {
            label: 'Timetable',
            description: 'Build and publish schedules',
            href: '/teaching/timetable',
            icon: Calendar,
            tone: 'petrol' as const,
          },
        ]
      : []),
  ];

  const toneClass = (tone: string) =>
    tone === 'petrol'
      ? 'text-petrol'
      : tone === 'brass'
        ? 'text-brass-ink'
        : tone === 'info'
          ? 'text-state-info'
          : tone === 'ok'
            ? 'text-state-ok'
            : 'text-state-warn';

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-h3 font-display text-ink">Teaching</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {subjects.isLoading || allocations.isLoading
              ? 'Loading…'
              : `${subjectCount} subjects · ${allocationCount} allocations · ${activeSubstitutes} active substitutes`}
            {overLoaded > 0 ? (
              <span className="ml-2 text-state-warn">· {overLoaded} over-loaded</span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <Link
              key={a.label}
              to={a.href}
              className="rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast press flex flex-col gap-1.5"
            >
              <Icon size={18} className={toneClass(a.tone)} />
              <div className="text-small font-medium text-ink leading-tight">{a.label}</div>
              <div className="text-caption text-ink-muted leading-tight">{a.description}</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
