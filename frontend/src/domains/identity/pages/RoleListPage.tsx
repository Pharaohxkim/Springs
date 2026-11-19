import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Can, ActionButton } from '@/foundation/permissions';
import { useRoles, useCreateRole } from '../hooks';

export default function RoleListPage() {
  const { data, isLoading, error } = useRoles();
  const create = useCreateRole();
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  return (
    <div className="flex flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Roles</h1>
        <Can permission="identity.role.manage">
          <ActionButton permission="identity.role.manage" onClick={() => setShowForm((s) => !s)}>
            {showForm ? 'Close' : 'New role'}
          </ActionButton>
        </Can>
      </header>

      {showForm && (
        <form
          className="flex flex-wrap items-end gap-2 rounded-md border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!code || !name) return;
            create.mutate({ code, name, permissionCodes: [] });
            setCode(''); setName(''); setShowForm(false);
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)}
              className="rounded-md border px-2 py-1.5 font-mono" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="rounded-md border px-2 py-1.5" />
          </label>
          <button type="submit" className="rounded-md border px-3 py-1.5 text-sm font-medium">
            Create
          </button>
        </form>
      )}

      {isLoading && <div className="text-sm opacity-70">Loading…</div>}
      {error && <div className="text-sm">Failed to load roles.</div>}

      {data && (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Name</th>
              <th>Code</th>
              <th>Permissions</th>
              <th>Users</th>
              <th>Type</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id} className="border-b">
                <td className="py-2">
                  <Link to={`/identity/roles/${r.id}`} className="underline">{r.name}</Link>
                </td>
                <td className="font-mono text-xs">{r.code}</td>
                <td>{r.permission_count}</td>
                <td>{r.user_count}</td>
                <td>{r.is_system ? 'System' : 'Custom'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}