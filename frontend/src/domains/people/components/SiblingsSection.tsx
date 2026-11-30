import { Link } from 'react-router-dom';
import { UsersThree } from '@phosphor-icons/react';
import { Avatar } from '@/foundation/design';
import { useStudentSiblings } from '../hooks';
import { formatStreamLabel } from '../constants';

export function SiblingsSection({ studentId }: { studentId: string }) {
  const { data } = useStudentSiblings(studentId);
  const siblings = data ?? [];

  if (siblings.length === 0) return null;

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center gap-2 mb-3">
        <UsersThree size={16} weight="bold" className="text-ink-muted" />
        <h2 className="text-h4 font-display text-ink">Siblings</h2>
        <span className="text-caption text-ink-muted">({siblings.length})</span>
      </div>
      <ul className="flex flex-col gap-2">
        {siblings.map((s) => {
          const streamLabel = formatStreamLabel(s.grade_name, s.stream_name);
          return (
            <li key={s.student_id}>
              <Link
                to={`/people/students/${s.student_id}`}
                className="flex items-center gap-3 rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast"
              >
                <Avatar name={s.full_name} seed={s.student_id} src={s.photo_url} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="text-small font-medium text-ink truncate">{s.full_name}</div>
                  <div className="text-caption text-ink-muted truncate tabular-nums">
                    {s.admission_number}
                    {streamLabel ? ` · ${streamLabel}` : ''}
                  </div>
                </div>
                <span className="text-caption text-ink-muted shrink-0">
                  {s.shared_guardians} shared
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
