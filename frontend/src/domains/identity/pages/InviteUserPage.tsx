import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X } from '@phosphor-icons/react';
import { PageHeader, Button, EmptyState, ErrorState, Field, Input, Select, RuledRule, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useRoles, useInviteUser, useInvitations, useCancelInvitation } from '../hooks';
import { subRolesFor } from '../constants';

export default function InviteUserPage() {
  const nav = useNavigate();
  const toast = useToast();
  const roles = useRoles();
  const invite = useInviteUser();
  const invitations = useInvitations('pending');
  const cancel = useCancelInvitation();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [subRole, setSubRole] = useState<string | null>(null);

  const role = (roles.data ?? []).find((r) => r.id === roleId);
  const subRoleOptions = role ? subRolesFor(role.code) : null;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || !fullName || !roleId) {
      toast.error('Missing fields', 'Email, name, and role are required.');
      return;
    }
    invite.mutate(
      { email, fullName, roleId, subRole },
      {
        onSuccess: () => {
          toast.success('Invitation recorded', email);
          nav('/identity/users');
        },
        onError: (err) => toast.error('Invitation failed', (err as Error).message),
      },
    );
  };

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="Invite user"
        subtitle="Record an invitation. The role and sub-role are applied when the recipient accepts."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Users', to: '/identity/users' },
          { label: 'Invite' },
        ]}
      />

      <form onSubmit={submit} className="bg-paper-raised border border-line rounded-md p-6 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Email" required>
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Full name" required>
            <Input
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Role"
            required
            {...(roles.isLoading ? { hint: 'Loading roles…' } : {})}
            {...(roles.error ? { error: 'Could not load roles.' } : {})}
          >
            <Select
              value={roleId}
              required
              disabled={roles.isLoading || !!roles.error}
              onValueChange={(v) => { setRoleId(v); setSubRole(null); }}
              options={[
                { value: '', label: 'Choose a role…' },
                ...(roles.data ?? [])
                  .filter((r) => r.code !== 'super_admin')
                  .map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
          </Field>
          {subRoleOptions ? (
            <Field label="Sub-role">
              <Select
                value={subRole ?? ''}
                onValueChange={(v) => setSubRole(v || null)}
                options={[
                  { value: '', label: '—' },
                  ...subRoleOptions.map((s) => ({ value: s, label: s })),
                ]}
              />
            </Field>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" size="md" type="button" onClick={() => nav('/identity/users')}>
            Cancel
          </Button>
          <Button variant="primary" size="md" type="submit" loading={invite.isPending}>
            <Plus size={16} weight="bold" />
            Record invitation
          </Button>
        </div>
      </form>

      <div className="mt-8">
        <h2 className="text-h4 font-display text-ink mb-3">Pending invitations</h2>
        {invitations.error ? (
          <ErrorState
            title="Couldn't load pending invitations"
            message={invitations.error.message}
            onRetry={() => { void invitations.refetch(); }}
          />
        ) : (invitations.data ?? []).length === 0 ? (
          <EmptyState
            title="No pending invitations"
            description="Invitations you record will show up here until accepted or expired."
          />
        ) : (
          <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
            <ul>
              {(invitations.data ?? []).map((i) => (
                <li
                  key={i.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line first:border-t-0"
                >
                  <div className="min-w-0">
                    <div className="text-small text-ink truncate">{i.email}</div>
                    <div className="text-caption text-ink-muted">
                      {i.role_name}
                      {i.sub_role ? ` · ${i.sub_role}` : ''} · expires{' '}
                      {new Date(i.expires_at).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => cancel.mutate(i.id, {
                      onSuccess: () => toast.success('Invitation cancelled', i.email),
                    })}
                    aria-label="Cancel invitation"
                    className="rounded-md p-1.5 text-ink-muted hover:text-state-danger hover:bg-paper-sunk transition-colors duration-fast press"
                  >
                    <X size={16} weight="bold" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Note: v1.0 records the invitation. Dispatch the invite email from the
        Supabase dashboard until Domain 8 provides a provider.
      </p>
    </PageWrapper>
  );
}