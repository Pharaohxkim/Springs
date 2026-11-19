import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import { useUsers, useRoles } from '../hooks';
import { UserStatusBadge } from '../components/UserStatusBadge';
import { RoleBadge } from '../components/RoleBadge';

export default function UserListPage() {
  const [search, setSearch] = useState('');
  const [roleCode, setRoleCode] = useState<string>('');
  const [status, setStatus] = useState<string>('');

  const { data, isLoading, error } = useUsers({
    search: search || undefined,
    role_code: roleCode || null,
    status: status || null,
  });
  const roles = useRoles();

  const items = useMemo(() => data?.items ?? [], [data]);

  return (
    <div className="flex flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Users</h1>
        <Can permission="identity.user.create">
          <Link to="/identity/users/invite" className="rounded-md border px-3 py-1.5 text-sm font-medium">
            Invite user
          </Link>
        </Can>
      </header>

      <div className="flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search email or name"
          className="min-w-[14rem] rounded-md border px-3 py-1.5 text-sm"
        />
        <select
          value={roleCode}
          onChange={(e) => setRoleCode(e.target.value)}
          className="rounded-md border px-3 py-1.5 text-sm"
        >
          <option value="">All roles</option>
          {(roles.data ?? []).map((r) => (
            <option key={r.id} value={r.code}>{r.name}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border px-3 py-1.5 text-sm"
        >
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="invited">Invited</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {isLoading && <div className="text-sm opacity-70">Loading…</div>}
      {error && <div className="text-sm">Failed to load users.</div>}

      {!isLoading && !error && (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Name</th>
              <th>Email</th>
              <th>Roles</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} className="border-b">
                <td className="py-2">
                  <Link to={`/identity/users/${u.id}`} className="underline">
                    {u.full_name ?? '(no name)'}
                  </Link>
                </td>
                <td>{u.email}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <RoleBadge key={r.id} code={r.role_code} name={r.role_name} subRole={r.sub_role} />
                    ))}
                  </div>
                </td>
                <td><UserStatusBadge status={u.status} /></td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={4} className="py-4 text-center opacity-70">No users found.</td></tr>
            )}
          </tbody>
        </table>
      )}

      {data && data.total > items.length && (
        <div className="text-xs opacity-70">
          Showing {items.length} of {data.total}
        </div>
      )}
    </div>
  );
}