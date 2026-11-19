import { Link } from 'react-router-dom';
import { useInvitations } from '../hooks';

export function UserHomeWidget() {
  const { data } = useInvitations('pending');
  const pending = data?.length ?? 0;
  return (
    <div className="rounded-md border p-4">
      <div className="text-xs font-medium opacity-70">Identity</div>
      <div className="mt-1 text-2xl font-semibold">{pending}</div>
      <div className="text-sm opacity-70">Pending invitations</div>
      <div className="mt-3 flex gap-2 text-sm">
        <Link to="/identity/users" className="underline">Users</Link>
        <Link to="/identity/users/invite" className="underline">Invite</Link>
      </div>
    </div>
  );
}