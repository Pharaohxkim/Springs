import { Link } from 'react-router-dom';
import { StarIcon } from '@phosphor-icons/react';
import { Avatar } from '@/foundation/design';
import { RELATIONSHIP_LABELS } from '../constants';
import type { GuardianLinkedStudent } from '../types';

export function GuardianLinkedStudentCard({ student }: { student: GuardianLinkedStudent }) {
  return (
    <Link
      to={`/people/students/${student.student_id}`}
      className="flex items-center gap-3 rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast"
    >
      <Avatar
        name={student.full_name}
        seed={student.student_id}
        src={student.photo_url}
        size={32}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-small font-medium text-ink truncate">{student.full_name}</span>
          {student.is_primary ? (
            <span className="inline-flex items-center gap-1 text-caption text-brass-ink font-medium">
              <StarIcon size={11} weight="fill" />
              Primary
            </span>
          ) : null}
        </div>
        <div className="text-caption text-ink-muted truncate tabular-nums">
          {student.admission_number}
          {student.grade_name
            ? ` · ${student.grade_name}${student.stream_name ? ` · ${student.stream_name}` : ''}`
            : ''}
        </div>
      </div>
      <div className="flex flex-col items-end gap-0.5 text-caption text-ink-muted shrink-0">
        <span className="capitalize">{RELATIONSHIP_LABELS[student.relationship]}</span>
        <div className="flex gap-1">
          {!student.has_custody ? <span title="No custody">🚫</span> : null}
          {!student.can_pickup ? <span title="No pickup">✋</span> : null}
          {student.is_emergency ? <span title="Emergency contact">🚨</span> : null}
        </div>
      </div>
    </Link>
  );
}
