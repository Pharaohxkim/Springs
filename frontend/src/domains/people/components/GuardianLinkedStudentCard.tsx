import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  HandPalmIcon,
  ProhibitIcon,
  StarIcon,
  WarningIcon,
} from '@phosphor-icons/react';
import { Avatar } from '@/foundation/design';
import { formatStreamLabel, RELATIONSHIP_LABELS } from '../constants';
import type { GuardianLinkedStudent } from '../types';

export function GuardianLinkedStudentCard({ student }: { student: GuardianLinkedStudent }) {
  const streamLabel = formatStreamLabel(student.grade_name, student.stream_name);

  return (
    <Link
      to={`/people/students/${student.student_id}`}
      className="flex items-start gap-3 rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast sm:items-center"
    >
      <Avatar
        name={student.full_name}
        seed={student.student_id}
        src={student.photo_url}
        size={32}
        className="mt-0.5 sm:mt-0"
      />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 flex-1 break-words text-small font-medium text-ink">
            {student.full_name}
          </span>
          {student.is_primary ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-caption font-medium text-brass-ink">
              <StarIcon size={11} weight="fill" />
              Primary
            </span>
          ) : null}
          <span className="shrink-0 rounded-sm bg-paper-sunk px-2 py-0.5 text-micro text-ink-muted capitalize">
            {RELATIONSHIP_LABELS[student.relationship]}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-1 text-caption text-ink-muted tabular-nums">
          <span className="break-words">{student.admission_number}</span>
          {streamLabel ? <span className="break-words">· {streamLabel}</span> : null}
        </div>
        {!student.has_custody || !student.can_pickup || student.is_emergency ? (
          <ul aria-label="Guardian contact flags" className="mt-2 flex flex-wrap gap-1.5">
            {!student.has_custody ? (
              <li className="inline-flex items-center gap-1 rounded-sm bg-state-danger/10 px-1.5 py-0.5 text-micro text-state-danger">
                <ProhibitIcon size={12} aria-hidden="true" />
                No custody
              </li>
            ) : null}
            {!student.can_pickup ? (
              <li className="inline-flex items-center gap-1 rounded-sm bg-state-warn/10 px-1.5 py-0.5 text-micro text-state-warn">
                <HandPalmIcon size={12} aria-hidden="true" />
                No pickup
              </li>
            ) : null}
            {student.is_emergency ? (
              <li className="inline-flex items-center gap-1 rounded-sm bg-petrol/10 px-1.5 py-0.5 text-micro text-petrol">
                <WarningIcon size={12} aria-hidden="true" />
                Emergency contact
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      <ArrowRightIcon
        size={16}
        className="mt-1 shrink-0 text-ink-muted sm:mt-0"
        aria-hidden="true"
      />
    </Link>
  );
}
