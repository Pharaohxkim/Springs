import { Link } from 'react-router-dom';
import { ArrowRightIcon, PrinterIcon, XIcon } from '@phosphor-icons/react';
import { Avatar } from '@/foundation/design';
import { StudentStatusBadge } from './StudentStatusBadge';
import { MedicalAlertBadge } from './MedicalAlertBadge';
import { formatStreamLabel } from '../constants';
import { GENDER_LABELS } from '../constants';
import type { StudentListItem } from '../types';

function formatDate(value: string | null) {
  if (!value) return 'Not available';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'Not available';

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="mt-1 truncate text-small font-medium text-ink">{value}</dd>
    </div>
  );
}

export function StudentPreview({
  student,
  onClose,
  canReadProfile = false,
  canReadMedical = false,
}: {
  student: StudentListItem;
  onClose: () => void;
  canReadProfile?: boolean;
  canReadMedical?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-md border border-line bg-paper-raised shadow-elev1">
        <header className="relative overflow-hidden bg-petrol px-5 py-5 text-ink-inverse sm:px-6 sm:py-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-pill border-[12px] border-brass/30"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student preview"
            title="Close preview"
            className="absolute right-3 top-3 z-10 inline-flex h-11 items-center justify-center gap-1.5 rounded-md px-2 text-small font-medium text-ink-inverse transition-colors hover:bg-paper-raised/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            <XIcon size={20} weight="bold" aria-hidden="true" />
            <span>Close</span>
          </button>
          <div className="relative flex items-center gap-4 pr-20">
            <Avatar
              name={student.full_name}
              seed={student.id}
              src={canReadProfile ? student.photo_url : null}
              size={64}
              className="shrink-0 rounded-pill ring-4 ring-paper-raised/20"
            />
            <div className="min-w-0 flex-1">
              <p className="text-micro font-medium uppercase tracking-[0.12em] text-ink-inverse/75">
                {canReadProfile ? 'Student profile' : 'Student roster'}
              </p>
              <h2 className="mt-1 break-words text-h2 font-display leading-tight text-ink-inverse">
                {student.full_name}
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-sm bg-paper-raised/10 px-2 py-1 font-mono text-caption tabular-nums text-ink-inverse">
                  {student.admission_number}
                </span>
                <StudentStatusBadge status={student.status} onDarkSurface />
                {canReadMedical && student.medical_alert ? (
                  <MedicalAlertBadge onDarkSurface />
                ) : null}
              </div>
              <p className="mt-2 text-small text-ink-inverse/80">
                {formatStreamLabel(student.grade_name, student.stream_name) ?? 'No stream assigned'}
              </p>
            </div>
          </div>
        </header>

        <div className="p-5 sm:p-6">
          <h3 className="text-h4 font-display text-ink">Basic details</h3>
          <div className="mt-4 grid gap-5 md:grid-cols-2 md:gap-6">
            {canReadProfile ? (
              <section aria-labelledby="student-preview-personal">
                <h4
                  id="student-preview-personal"
                  className="border-b border-line pb-2 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                >
                  Personal
                </h4>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4">
                  <DetailField label="Date of birth" value={formatDate(student.date_of_birth)} />
                  <DetailField
                    label="Age"
                    value={student.age === null ? 'Not available' : `${String(student.age)} years`}
                  />
                  <DetailField
                    label="Gender"
                    value={student.gender ? GENDER_LABELS[student.gender] : 'Not available'}
                  />
                </dl>
              </section>
            ) : null}
            <section aria-labelledby="student-preview-enrolment">
              <h4
                id="student-preview-enrolment"
                className="border-b border-line pb-2 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
              >
                Enrolment
              </h4>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4">
                {canReadProfile ? (
                  <DetailField label="Enrolled on" value={formatDate(student.enrolled_on)} />
                ) : null}
                <DetailField label="Grade" value={student.grade_name ?? 'Not assigned'} />
                <DetailField label="Stream" value={student.stream_name ?? 'Not assigned'} />
                {canReadProfile && student.exited_on ? (
                  <DetailField label="Exited on" value={formatDate(student.exited_on)} />
                ) : null}
              </dl>
            </section>
          </div>
          {canReadProfile && student.exit_reason ? (
            <p className="mt-4 border-t border-line pt-3 text-caption text-ink-muted">
              Exit reason: <span className="text-ink">{student.exit_reason}</span>
            </p>
          ) : null}
        </div>
      </section>

      {canReadProfile ? (
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/people/students/${student.id}`}
            className="inline-flex h-10 min-h-11 items-center justify-center gap-2 rounded-md bg-petrol px-4 text-small font-medium text-ink-inverse shadow-elev1 transition-colors duration-fast hover:bg-petrol-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            Open full profile
            <ArrowRightIcon size={16} weight="bold" />
          </Link>
          <a
            href={`/people/students/${student.id}/id-card`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-paper-raised px-4 text-small font-medium text-ink transition-colors duration-fast hover:border-line-strong hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            <PrinterIcon size={16} weight="bold" />
            Print ID
          </a>
        </div>
      ) : null}
    </div>
  );
}
