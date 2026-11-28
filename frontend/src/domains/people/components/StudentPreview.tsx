import { Link } from 'react-router-dom';
import { ArrowRight, Printer } from '@phosphor-icons/react';
import { Avatar } from '@/foundation/design';
import { StudentStatusBadge } from './StudentStatusBadge';
import { MedicalAlertBadge } from './MedicalAlertBadge';
import { GENDER_LABELS } from '../constants';
import type { StudentListItem } from '../types';

function formatDate(value: string) {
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

export function StudentPreview({ student }: { student: StudentListItem }) {
  return (
    <div className="flex flex-col gap-5">
      <section className="relative overflow-hidden rounded-md border border-line bg-paper-raised p-5 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-1 bg-petrol" aria-hidden />
        <div className="flex flex-wrap items-start gap-4">
          <Avatar
            name={student.full_name}
            seed={student.id}
            src={student.photo_url}
            size={96}
            className="rounded-md ring-4 ring-paper-sunk"
          />
          <div className="min-w-0 flex-1">
            <p className="text-micro font-medium uppercase tracking-[0.12em] text-ink-muted">
              Student profile
            </p>
            <h2 className="mt-1 break-words text-h2 font-display leading-tight text-ink">
              {student.full_name}
            </h2>
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <span className="rounded-sm bg-paper-sunk px-2 py-1 font-mono text-caption tabular-nums text-ink-muted">
                {student.admission_number}
              </span>
              <StudentStatusBadge status={student.status} />
              {student.medical_alert ? <MedicalAlertBadge /> : null}
            </div>
            <p className="mt-3 text-small text-ink-muted">
              {student.stream_name
                ? `${student.grade_name ? `${student.grade_name} · ` : ''}${student.stream_name}`
                : 'No stream assigned'}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-md border border-line bg-paper-raised p-5">
          <h3 className="text-h4 font-display text-ink">Personal details</h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
            <DetailField label="Date of birth" value={formatDate(student.date_of_birth)} />
            <DetailField label="Age" value={`${student.age} years`} />
            <DetailField label="Gender" value={GENDER_LABELS[student.gender] ?? 'Not specified'} />
          </dl>
        </section>

        <section className="rounded-md border border-line bg-paper-raised p-5">
          <h3 className="text-h4 font-display text-ink">Enrolment</h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
            <DetailField label="Enrolled on" value={formatDate(student.enrolled_on)} />
            <DetailField label="Grade" value={student.grade_name ?? 'Not assigned'} />
            <DetailField label="Stream" value={student.stream_name ?? 'Not assigned'} />
            {student.exited_on ? (
              <DetailField label="Exited on" value={formatDate(student.exited_on)} />
            ) : null}
          </dl>
          {student.exit_reason ? (
            <p className="mt-4 border-t border-line pt-3 text-caption text-ink-muted">
              Exit reason: <span className="text-ink">{student.exit_reason}</span>
            </p>
          ) : null}
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/people/students/${student.id}`}
          className="inline-flex h-10 min-h-11 items-center justify-center gap-2 rounded-md bg-petrol px-4 text-small font-medium text-ink-inverse shadow-elev1 transition-colors duration-fast hover:bg-petrol-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
        >
          Open profile
          <ArrowRight size={16} weight="bold" />
        </Link>
        <a
          href={`/people/students/${student.id}/id-card`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-paper-raised px-4 text-small font-medium text-ink transition-colors duration-fast hover:border-line-strong hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
        >
          <Printer size={16} weight="bold" />
          Print ID
        </a>
      </div>
    </div>
  );
}