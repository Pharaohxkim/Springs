import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PageHeader, Button, Field, Input, StampBadge, Skeleton, EmptyState, ErrorState, Separator, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import type { Permission } from '@/foundation/permissions';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useRole, usePermissions, useUpdateRole, useDeleteRole } from '../hooks';
import { PermissionMatrix } from '../components/PermissionMatrix';

export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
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
  }, [role.data?.id]);

  if (role.isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-8" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (role.error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load this role"
          message={role.error.message}
          onRetry={() => { void role.refetch(); }}
        />
      </PageWrapper>
    );
  }
  if (!role.data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Role not found"
          action={<Button variant="secondary" onClick={() => nav('/identity/roles')}>Back to roles</Button>}
        />
      </PageWrapper>
    );
  }

  const isSuperAdmin = role.data.code === 'super_admin';

  return (
    <PageWrapper>
      <PageHeader
        title={role.data.name}
        subtitle={`${role.data.permissions.length} permission${role.data.permissions.length === 1 ? '' : 's'} · role code ${role.data.code}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Identity', to: '/identity/users' },
          { label: 'Roles', to: '/identity/roles' },
          { label: role.data.name },
        ]}
        actions={
          <Can permission="identity.role.manage">
            {!isSuperAdmin && (
              <>
                <Button
                  variant="destructive-ghost"
                  size="md"
                  onClick={() => {
                    if (!window.confirm(`Delete role "${role.data!.name}"?`)) return;
                    del.mutate(role.data!.id, {
                      onSuccess: () => {
                        toast.success('Role deleted', role.data!.name);
                        nav('/identity/roles');
                      },
                      onError: (err) => toast.error('Could not delete', (err as Error).message),
                    });
                  }}
                >
                  Delete
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  loading={update.isPending}
                  onClick={() => {
                    update.mutate(
                      { roleId: role.data!.id, name, permissionCodes: Array.from(selected) },
                      { onSuccess: () => toast.success('Role saved', name) },
                    );
                  }}
                >
                  Save changes
                </Button>
              </>
            )}
          </Can>
        }
      />

      <DetailLayout
        main={
          <section className="bg-paper-raised border border-line rounded-md p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-h4 font-display text-ink">Permissions</h2>
              {isSuperAdmin ? <StampBadge tone="warning">All permissions</StampBadge> : null}
            </div>
            {catalog.data ? (
              <PermissionMatrix
                catalog={catalog.data}
                selected={selected}
                onChange={setSelected}
                disabled={isSuperAdmin}
              />
            ) : (
              catalog.error ? (
                <ErrorState
                  title="Couldn't load permissions"
                  message={catalog.error.message}
                  onRetry={() => { void catalog.refetch(); }}
                />
              ) : <Skeleton className="h-64 w-full" />
            )}
          </section>
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <Field label="Name">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isSuperAdmin}
                />
              </Field>
              <Separator className="my-4" />
              <dl className="flex flex-col gap-2 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Type</dt>
                  <dd>
                    <StampBadge tone={role.data.is_system ? 'draft' : 'success'}>
                      {role.data.is_system ? 'System' : 'Custom'}
                    </StampBadge>
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Code</dt>
                  <dd className="font-mono text-caption text-ink">{role.data.code}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Permissions</dt>
                  <dd className="tabular-nums text-ink">{selected.size}</dd>
                </div>
              </dl>
            </section>
          </>
        }
      />
    </PageWrapper>
  );
}