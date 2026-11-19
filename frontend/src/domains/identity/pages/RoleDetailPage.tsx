import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Can, ActionButton } from '@/foundation/permissions';
import type { Permission } from '@/foundation/permissions';
import { useRole, usePermissions, useUpdateRole, useDeleteRole } from '../hooks';
import { PermissionMatrix } from '../components/PermissionMatrix';

export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const role = useRole(id);
  const catalog = usePermissions();
  const update = useUpdateRole();
  const del = useDeleteRole();

  const [selected, setSelected] = useState<Set<Permission>>(new Set());
  const [name, setName] = useState('');

  useEffect(() => {
    if (role.data) {
      setSelected(new Set(role.data.permissions));
      setName(role.data.name);
    }
  }, [role.data]);

  if (role.isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (!role.data) return <div className="p-6 text-sm">Role not found.</div>;

  const isSuperAdmin = role.data.code === 'super_admin';

  return (
    <div className="flex flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{role.data.name}</h1>
          <div className="font-mono text-xs opacity-70">{role.data.code}</div>
        </div>
        <div className="flex items-center gap-2">
          <Can permission="identity.role.manage">
            {!isSuperAdmin && (
              <ActionButton
                permission="identity.role.manage"
                onClick={() => {
                  if (!confirm(`Delete role ${role.data!.name}?`)) return;
                  del.mutate(role.data!.id, { onSuccess: () => nav('/identity/roles') });
                }}
              >
                Delete
              </ActionButton>
            )}
          </Can>
        </div>
      </header>

      {!isSuperAdmin && (
        <label className="flex max-w-md flex-col gap-1 text-sm">
          <span className="font-medium">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)}
            className="rounded-md border px-2 py-1.5" />
        </label>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold">Permissions</h2>
        {catalog.data ? (
          <PermissionMatrix
            catalog={catalog.data}
            selected={selected}
            onChange={setSelected}
            disabled={isSuperAdmin}
          />
        ) : (
          <div className="text-sm opacity-70">Loading catalog…</div>
        )}
      </section>

      {!isSuperAdmin && (
        <Can permission="identity.role.manage">
          <ActionButton
            permission="identity.role.manage"
            onClick={() => {
              update.mutate({
                roleId: role.data!.id,
                name,
                permissionCodes: Array.from(selected),
              });
            }}
          >
            Save
          </ActionButton>
        </Can>
      )}
    </div>
  );
}