import { Link } from 'react-router-dom';
import { ArrowRight, Printer } from '@phosphor-icons/react';
import { Avatar, Button, Separator } from '@/foundation/design';
import { StudentStatusBadge } from './StudentStatusBadge';
import { MedicalAlertBadge } from './MedicalAlertBadge';
import { GENDER_LABELS } from '../constants';
import type { StudentListItem } from '../types';

export function StudentPreview({ student }: { student: StudentListItem }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-4">
        <Avatar name={student.full_name} seed={student.id} size={64} />
        <div className="min-w-0 flex-1">
          <h2 className="text-h3 font-display text-ink truncate">{student.full_name}</h2>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            <span className="text-caption tabular-nums text-ink-muted">
              {student.admission_number}
            </span>
            <StudentStatusBadge status={student.status} />
            {student.medical_alert ? <MedicalAlertBadge /> : null}
          </div>
          {student.stream_name ? (
            <div className="mt-1 text-small text-ink-muted">
              {student.grade_name} · {student.stream_name}
            </div>
          ) : (
            <div className="mt-1 text-small text-state-warn">No stream assigned</div>
          )}
        </div>
      </div>

      <Separator />

      <dl className="grid grid-cols-2 gap-y-3 gap-x-6 text-small">
        <div>
          <dt className="text-caption text-ink-muted">Date of birth</dt>
          <dd className="text-ink tabular-nums mt-0.5">
            {new Date(student.date_of_birth).toLocaleDateString('en-GB', {
              day: '2-digit', month: 'short', year: 'numeric',
            })}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">Age</dt>
          <dd className="text-ink mt-0.5">{student.age} years</dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">Gender</dt>
          <dd className="text-ink mt-0.5">{GENDER_LABELS[student.gender]}</dd>
        </div>
        <div>
          <dt className="text-caption text-ink-muted">Enrolled</dt>
          <dd className="text-ink tabular-nums mt-0.5">
            {new Date(student.enrolled_on).toLocaleDateString('en-GB', {
              day: '2-digit', month: 'short', year: 'numeric',
            })}
          </dd>
        </div>
      </dl>

      <Separator />

      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/people/students/${student.id}`}>
          <Button variant="primary" size="md">
            Open profile
            <ArrowRight size={16} weight="bold" />
          </Button>
        </Link>
        <a href={`/people/students/${student.id}/id-card`} target="_blank" rel="noreferrer">
          <Button variant="secondary" size="md">
            <Printer size={16} weight="bold" />
            Print ID
          </Button>
        </a>
      </div>
    </div>
  );
}