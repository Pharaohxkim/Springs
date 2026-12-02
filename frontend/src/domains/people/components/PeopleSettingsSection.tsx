import { Link } from 'react-router-dom';
import { useCan } from '@/foundation/permissions';

export function PeopleSettingsSection() {
  const { allowed: canReadStudents } = useCan('people.student.read');
  const { allowed: canReadGuardians } = useCan('people.guardian.read');
  const { allowed: canReadStaff } = useCan('people.staff.read');

  return (
    <div className="flex flex-col gap-2">
      {canReadStudents ? (
        <>
          <Link to="/people/students" className="underline">
            Students
          </Link>
          <Link to="/people/alumni" className="underline">
            Alumni
          </Link>
        </>
      ) : null}
      {canReadGuardians ? (
        <Link to="/people/guardians" className="underline">
          Guardians
        </Link>
      ) : null}
      {canReadStaff ? (
        <Link to="/people/staff" className="underline">
          Staff
        </Link>
      ) : null}
    </div>
  );
}
