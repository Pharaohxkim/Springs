import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoles, useInviteUser, useInvitations, useCancelInvitation } from '../hooks';
import { SubRolePicker } from '../components/SubRolePicker';
import { subRolesFor } from '../constants';

export default function InviteUserPage() {
  const nav = useNavigate();
  const roles = useRoles();
  const invite = useInviteUser();
  const invitations = useInvitations('pending');
  const cancel = useCancelInvitation();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [subRole, setSubRole] = useState<string | null>(null);

  const role = (roles.data ?? []).find((r) => r.id === roleId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !fullName || !roleId) return;
    invite.mutate(
      { email, fullName, roleId, subRole },
      { onSuccess: () => nav('/identity/users') },
    );
  };

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold">Invite user</h1>

      <form onSubmit={submit} className="flex max-w-lg flex-col gap-3 rounded-md border p-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email</span>
          <input type="email" required value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border px-2 py-1.5" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Full name</span>
          <input required value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-md border px-2 py-1.5" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Role</span>
          <select required value={roleId}
            onChange={(e) => { setRoleId(e.target.value); setSubRole(null); }}
            className="rounded-md border px-2 py-1.5">
            <option value="">—</option>
            {(roles.data ?? []).filter((r) => r.code !== 'super_admin').map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </label>
        {role && subRolesFor(role.code) ? (
          <SubRolePicker roleCode={role.code} value={subRole} onChange={setSubRole} />
        ) : null}

        <button
          type="submit"
          disabled={invite.isPending}
          className="rounded-md border px-3 py-1.5 text-sm font-medium"
        >
          {invite.isPending ? 'Inviting…' : 'Record invitation'}
        </button>
        <p className="text-xs opacity-70">
          v1.0 records the invitation. The invite email must be sent from the
          Supabase dashboard (deferred — see freeze doc). When the recipient
          accepts, the invitation's role and sub-role are applied automatically.
        </p>
      </form>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Pending invitations</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {(invitations.data ?? []).map((i) => (
            <li key={i.id} className="flex items-center justify-between rounded-md border px-3 py-2">
              <span>
                {i.email} — {i.role_name}{i.sub_role ? ` · ${i.sub_role}` : ''} — expires {new Date(i.expires_at).toLocaleDateString()}
              </span>
              <button
                type="button"
                onClick={() => cancel.mutate(i.id)}
                className="rounded-md border px-2 py-0.5 text-xs"
              >
                Cancel
              </button>
            </li>
          ))}
          {(invitations.data ?? []).length === 0 && <li className="opacity-70">No pending invitations.</li>}
        </ul>
      </section>
    </div>
  );
}