import { useState, type FormEvent } from 'react';
import { Plus } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, StampBadge, RuledRule, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, DataTable, FormDrawer, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useRoles, useCreateRole } from '../hooks';

export default function RoleListPage() {
  const toast = useToast();
  const { data, isLoading, error, refetch } = useRoles();
  const create = useCreateRole();
  const [showNew, setShowNew] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  useKeyboardShortcuts({ n: () => setShowNew(true) });

  const roles = data ?? [];

  return (
    <PageWrapper>
      <PageHeader
        title="Roles"
        subtitle="Permission bundles. System roles are fixed; custom roles are yours."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Identity', to: '/identity/users' },
          { label: 'Roles' },
        ]}
        actions={
          <Can permission="identity.role.manage">
            <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
              <Plus size={16} weight="bold" />
              New role
            </Button>
          </Can>
        }
      />

      <DataTable
        loading={isLoading}
        error={error}
        onRetry={() => { void refetch(); }}
        rows={roles}
        rowKey={(r) => r.id}
        rowLink={(r) => `/identity/roles/${r.id}`}
        empty={{
          title: 'No roles yet',
          description: 'Create a role to define a reusable set of permissions.',
          action: (
            <Can permission="identity.role.manage">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                Create role
              </Button>
            </Can>
          ),
        }}
        columns={[
          { key: 'name', header: 'Name', cell: (r) => <span className="text-small text-ink">{r.name}</span> },
          { key: 'code', header: 'Code', cell: (r) => <span className="font-mono text-caption text-ink-muted">{r.code}</span>, hideOnMobile: true },
          { key: 'perms', header: 'Permissions', align: 'right', cell: (r) => <span className="text-small tabular-nums">{r.permission_count}</span> },
          { key: 'users', header: 'Users', align: 'right', cell: (r) => <span className="text-small tabular-nums">{r.user_count}</span>, hideOnMobile: true },
          {
            key: 'type',
            header: 'Type',
            cell: (r) => <StampBadge tone={r.is_system ? 'draft' : 'success'}>{r.is_system ? 'System' : 'Custom'}</StampBadge>,
          },
        ]}
        footer={
          <>
            <RuledRule className="mb-3" />
            <span>{roles.length} roles · {roles.filter((r) => r.is_system).length} system, {roles.filter((r) => !r.is_system).length} custom</span>
          </>
        }
      />

      <FormDrawer
        open={showNew}
        onClose={() => setShowNew(false)}
        title="New role"
        description="Role codes are immutable. You'll add permissions on the role detail page."
        footer={
          <>
            <Button type="button" variant="secondary" size="md" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button
              type="submit"
              form="new-role-form"
              variant="primary"
              size="md"
              loading={create.isPending}
            >
              Create
            </Button>
          </>
        }
      >
        <form
          id="new-role-form"
          className="flex flex-col gap-4"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            create.mutate(
              { code, name, permissionCodes: [] },
              {
                onSuccess: () => {
                  toast.success('Role created', name);
                  setCode('');
                  setName('');
                  setShowNew(false);
                },
                onError: (err) => toast.error('Could not create role', err.message),
              },
            );
          }}
        >
          <Field label="Code" required>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. head_of_department"
              className="font-mono"
            />
          </Field>
          <Field label="Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Head of Department"
            />
          </Field>
        </form>
      </FormDrawer>
    </PageWrapper>
  );
}