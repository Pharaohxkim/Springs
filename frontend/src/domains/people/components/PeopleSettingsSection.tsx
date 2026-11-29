import { Link } from 'react-router-dom';

export function PeopleSettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/people/students" className="underline">Students</Link>
      <Link to="/people/guardians" className="underline">Guardians</Link>
      <Link to="/people/alumni" className="underline">Alumni</Link>
      <Link to="/people/staff" className="underline">Staff</Link>
    </div>
  );
}