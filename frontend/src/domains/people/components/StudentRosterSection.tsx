import { Link } from 'react-router-dom';
import { UsersThreeIcon, WarningIcon } from '@phosphor-icons/react';
import { Avatar, Skeleton, EmptyState } from '@/foundation/design';
import { useCan } from '@/foundation/permissions';
import type { SlotContext } from '@/foundation/slots';
import { useStreamRoster } from '../hooks';

export function StudentRosterSection({ entityId }: SlotContext) {
  const { allowed: canReadProfile } = useCan('people.student.profile.read');
  const { allowed: canReadMedical } = useCan('people.student.medical.read');
  const { allowed: canCreateStudents } = useCan('people.student.create');
  const { data, isLoading } = useStreamRoster(entityId);
  const students = data ?? [];

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <UsersThreeIcon size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">
            Students
            {students.length > 0 ? (
              <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
                ({students.length})
              </span>
            ) : null}
          </h2>
        </div>
        <Link to="/people/students" className="text-caption text-petrol hover:underline">
          View all students
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-md" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <EmptyState
          title="No students in this stream"
          description={
            canCreateStudents
              ? 'Enrol students into this stream from the Students page.'
              : 'No students are currently enrolled in this stream.'
          }
        />
      ) : (
        <ul className="flex flex-col gap-1">
          {students.map((s) => {
            const row = (
              <div className="flex items-center gap-3">
                <Avatar
                  name={s.full_name}
                  seed={s.student_id}
                  src={canReadProfile ? s.photo_url : null}
                  size={32}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-small font-medium text-ink truncate">
                      {s.full_name}
                    </span>
                    {canReadMedical && s.medical_alert ? (
                      <span
                        className="text-state-danger"
                        title="Medical alert on file"
                      >
                        <WarningIcon size={12} weight="fill" />
                      </span>
                    ) : null}
                    {s.status !== 'active' ? (
                      <span className="text-caption text-ink-muted capitalize">
                        · {s.status}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-caption text-ink-muted tabular-nums truncate">
                    {s.admission_number}
                  </div>
                </div>
              </div>
            );
            return (
              <li key={s.student_id}>
                {canReadProfile ? (
                  <Link
                    to={`/people/students/${s.student_id}`}
                    className="flex items-center gap-3 rounded-md border border-line bg-paper p-2.5 hover:bg-paper-sunk transition-colors duration-fast"
                  >
                    {row}
                  </Link>
                ) : (
                  <div className="rounded-md border border-line bg-paper p-2.5">{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}