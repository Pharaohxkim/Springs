import { Link } from 'react-router-dom';

export function IdentitySettingsSection() {
  return (
    <div className="flex flex-col gap-2">
      <Link to="/identity/school-profile" className="underline">School profile</Link>
      <Link to="/identity/roles" className="underline">Roles</Link>
      <Link to="/identity/permissions" className="underline">Permission catalog</Link>
    </div>
  );
}