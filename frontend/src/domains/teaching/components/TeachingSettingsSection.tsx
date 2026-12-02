import { Link } from 'react-router-dom';
import { useCan } from '@/foundation/permissions';

export function TeachingSettingsSection() {
  const { allowed: canUpdateSubjects } = useCan('teaching.subject.update');
  const { allowed: canReadAllocations } = useCan('teaching.allocation.read');
  const { allowed: canReadAllWorkloads } = useCan('teaching.workload.read_all');
  const { allowed: canManageSubstitutes } = useCan('teaching.allocation.substitute');
  const { allowed: canReadTimetable } = useCan('teaching.timetable.read');

  return (
    <div className="flex flex-col gap-2">
      <Link to="/teaching/subjects" className="underline">
        Subjects
      </Link>
      {canUpdateSubjects ? (
        <Link to="/teaching/subjects/matrix" className="underline">
          Grade × subject matrix
        </Link>
      ) : null}
      {canReadAllocations ? (
        <Link to="/teaching/allocations" className="underline">
          Allocations
        </Link>
      ) : null}
      {canReadAllWorkloads ? (
        <Link to="/teaching/workload" className="underline">
          Workload
        </Link>
      ) : null}
      {canManageSubstitutes ? (
        <Link to="/teaching/substitutes" className="underline">
          Substitutes
        </Link>
      ) : null}
      {canReadTimetable ? (
        <Link to="/teaching/timetable" className="underline">
          Timetable
        </Link>
      ) : null}
    </div>
  );
}
