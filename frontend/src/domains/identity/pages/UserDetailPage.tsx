import { useParams } from 'react-router-dom';
import { Can, ActionButton } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import {
  useUser, useRoles, useUpdateUser, useToggleUserStatus,
  useAssignRole, useUnassignRole, useGrantOverride, useRevokeOverride,
} from '../hooks';
import { UserStatusBadge } from '../components/UserStatusBadge';
import { RoleBadge } from '../components/RoleBadge';
import { SubRolePicker } from '../components/SubRolePicker';
import { useState } from 'react';
import { subRolesFor } from '../constants';

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: user, isLoading, error } = useUser(id);
  const roles = useRoles();
  const updateUser = useUpdateUser();
  const toggleStatus = useToggleUserStatus();
  const assignRole = useAssignRole();
  const unassignRole = useUnassignRole();
  const grantOverride = useGrantOverride();
  const revokeOverride = useRevokeOverride();

  const [pickedRole, setPickedRole] = useState<string>('');
  const [pickedSubRole, setPickedSubRole] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  if (isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (error || !user) return <div className="p-6 text-sm">User not found.</div>;

  const availableRoles = (roles.data ?? []).filter(
    (r) => !user.roles.some((ur) => ur.role_code === r.code),
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{user.full_name ?? '(no name)'}</h1>
          <div className="text-sm opacity-70">{user.email}</div>
        </div>
        <div className="flex items-center gap-2">
          <UserStatusBadge status={user.status} />
          <Can permission="identity.user.disable">
            <ActionButton
              permission="identity.user.disable"
              onClick={() =>
                toggleStatus.mutate({ userId: user.id, disable: user.status !== 'disabled' })
              }
            >
              {user.status === 'disabled' ? 'Enable' : 'Disable'}
            </ActionButton>
          </Can>
        </div>
      </header>

      <section className="rounded-md border p-4">
        <h2 className="mb-2 text-sm font-semibold">Roles</h2>
        <div className="flex flex-wrap gap-2">
          {user.roles.map((r) => (
            <div key={r.id} className="flex items-center gap-1">
              <RoleBadge code={r.role_code} name={r.role_name} subRole={r.sub_role} />
              <Can permission="identity.role.manage">
                <ActionButton
                  permission="identity.role.manage"
                  onClick={() => {
                    const why = window.prompt('Reason for unassigning this role?') ?? '';
                    if (why.length >= 3) {
                      unassignRole.mutate({ userId: user.id, roleCode: r.role_code, reason: why });
                    }
                  }}
                >
                  Remove
                </ActionButton>
              </Can>
            </div>
          ))}
          {user.roles.length === 0 && <div className="text-sm opacity-70">No roles.</div>}
        </div>

        <Can permission="identity.role.manage">
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Add role</span>
              <select
                value={pickedRole}
                onChange={(e) => { setPickedRole(e.target.value); setPickedSubRole(null); }}
                className="rounded-md border px-2 py-1.5"
              >
                <option value="">—</option>
                {availableRoles.map((r) => (
                  <option key={r.id} value={r.code}>{r.name}</option>
                ))}
              </select>
            </label>
            {pickedRole && subRolesFor(pickedRole) ? (
              <SubRolePicker roleCode={pickedRole} value={pickedSubRole} onChange={setPickedSubRole} />
            ) : null}
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (≥3 chars)"
              className="rounded-md border px-2 py-1.5 text-sm"
            />
            <ActionButton
              permission="identity.role.manage"
              onClick={() => {
                if (!pickedRole || reason.length < 3) return;
                assignRole.mutate({
                  userId: user.id, roleCode: pickedRole,
                  subRole: pickedSubRole, reason,
                });
                setPickedRole(''); setPickedSubRole(null); setReason('');
              }}
            >
              Assign
            </ActionButton>
          </div>
        </Can>
      </section>

      <section className="rounded-md border p-4">
        <h2 className="mb-2 text-sm font-semibold">Direct permission overrides</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {user.permission_grants.map((g) => (
            <li key={g.id} className="flex items-center justify-between">
              <span className="font-mono text-xs">+ {g.permission_code}</span>
              <ActionButton
                permission="identity.permission.grant"
                onClick={() => {
                  const why = window.prompt('Reason for lifting this grant?') ?? '';
                  if (why.length >= 3) {
                    revokeOverride.mutate({ userId: user.id, permission: g.permission_code as never, reason: why });
                  }
                }}
              >
                Revoke
              </ActionButton>
            </li>
          ))}
          {user.permission_revokes.map((r) => (
            <li key={r.id} className="flex items-center justify-between">
              <span className="font-mono text-xs">− {r.permission_code} — {r.reason}</span>
            </li>
          ))}
          {user.permission_grants.length + user.permission_revokes.length === 0 && (
            <li className="opacity-70">No overrides.</li>
          )}
        </ul>
        <Can permission="identity.permission.grant">
          <div className="mt-3 flex items-center gap-2">
            <input
              placeholder="permission.code"
              className="rounded-md border px-2 py-1.5 text-sm font-mono"
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                const code = (e.target as HTMLInputElement).value.trim();
                if (!code) return;
                const why = window.prompt('Reason for granting?') ?? '';
                if (why.length >= 3) {
                  grantOverride.mutate({ userId: user.id, permission: code as never, reason: why });
                  (e.target as HTMLInputElement).value = '';
                }
              }}
            />
          </div>
        </Can>
      </section>

      <DetailSlots entity="user" entityId={user.id} entityData={user} />
    </div>
  );
}