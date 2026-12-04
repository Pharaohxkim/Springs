import { Link } from 'react-router-dom';
import { ArrowRightIcon, CaretDownIcon } from '@phosphor-icons/react';
import {
  permissionIsGranted,
  type PermissionRow,
} from '@/foundation/permissions/useMyPermissions';

const SETUP_STEPS = [
  {
    title: 'Confirm the school profile',
    description: 'Set the school identity and contact details used across the app.',
    to: '/identity/school-profile',
    permission: 'identity.school_profile.read',
  },
  {
    title: 'Create the academic year and terms',
    description: 'Set the current academic frame before creating streams or enrolments.',
    to: '/academic/years',
    permission: 'academic.year.read',
  },
  {
    title: 'Invite staff and assign roles',
    description: 'Create user accounts and grant the roles needed for their work.',
    to: '/identity/users',
    permission: 'identity.user.read',
  },
  {
    title: 'Create staff records',
    description: 'Link each employment record to its accepted Identity account.',
    to: '/people/staff',
    permission: 'people.staff.read',
  },
  {
    title: 'Create streams and assign class teachers',
    description: 'Streams depend on the academic year; class-teacher assignment uses Identity roles.',
    to: '/academic/streams',
    permission: 'academic.stream.read',
  },
  {
    title: 'Enrol students and link guardians',
    description: 'Use the academic streams for enrolment, then connect each student to guardians.',
    to: '/people/students',
    permission: 'people.student.read',
  },
  {
    title: 'Invite and link student accounts',
    description: 'Match accepted Student-role accounts to student records for self-service access.',
    to: '/people/students',
    permission: 'people.student.account_link',
  },
  {
    title: 'Invite and link guardian accounts',
    description: 'Match accepted Guardian-role accounts to guardian records for family access.',
    to: '/people/guardians',
    permission: 'people.guardian.account_link',
  },
  {
    title: 'Configure subjects and grade coverage',
    description: 'Set up the subject catalog and the grade × subject matrix.',
    to: '/teaching/subjects',
    permission: 'teaching.subject.read',
  },
  {
    title: 'Allocate teachers to stream subjects',
    description: 'Allocations require an active staff record and an eligible teaching role.',
    to: '/teaching/allocations',
    permission: 'teaching.allocation.read',
  },
  {
    title: 'Build and publish timetables',
    description: 'Timetables use the streams and teacher allocations configured above.',
    to: '/teaching/timetable',
    permission: 'teaching.timetable.read',
  },
] as const;

export function AdminSetupGuide({
  permissions,
}: {
  permissions: readonly PermissionRow[] | undefined;
}) {
  const steps = SETUP_STEPS.filter((step) =>
    permissionIsGranted(permissions, step.permission),
  );
  if (steps.length === 0) return null;

  return (
    <details className="group mb-6 overflow-hidden rounded-lg border border-line bg-paper-raised shadow-elev1">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 marker:hidden transition-colors duration-fast hover:bg-paper-sunk sm:px-5">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brass-soft text-brass-ink">
            <span className="text-small font-semibold tabular-nums">{steps.length}</span>
          </span>
          <span className="min-w-0">
            <span
              id="admin-setup-heading"
              role="heading"
              aria-level={2}
              className="block font-display text-h3 text-ink"
            >
              School setup roadmap
            </span>
            <span className="mt-0.5 block text-caption text-ink-muted">
              Cross-domain steps for setting up a school or a new academic year.
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-caption font-medium text-petrol">
          <span className="hidden sm:inline">{steps.length} steps</span>
          <CaretDownIcon
            aria-hidden="true"
            size={18}
            className="transition-transform duration-fast group-open:rotate-180"
          />
        </span>
      </summary>
      <div className="border-t border-line px-4 pb-4 pt-3 sm:px-5">
        <ol className="grid gap-2 sm:grid-cols-2">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Link
                to={step.to}
                className="flex h-full items-start gap-3 rounded-md border border-line bg-paper p-3 transition-colors duration-fast hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-caption font-medium text-ink-muted">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-small font-medium text-ink">{step.title}</span>
                  <span className="mt-1 block text-caption text-ink-muted">
                    {step.description}
                  </span>
                </span>
                <ArrowRightIcon size={14} className="mt-1 shrink-0 text-ink-muted" weight="bold" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
