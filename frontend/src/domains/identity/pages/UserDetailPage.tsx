import { useMemo, useState, type SubmitEvent } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Trash, Plus, ShieldCheck } from '@phosphor-icons/react';
import {
  PageHeader, Button, Field, Input, Select, StampBadge, Avatar, Separator, RuledRule,
  EmptyState, ErrorState, Skeleton, useToast,
  Modal,
} from '@/foundation/design';
import { Can, ActionButton } from '@/foundation/permissions';
import { isPermission } from '@/foundation/permissions/catalog';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import {
  useUser, useRoles, useToggleUserStatus, useAssignRole, useUnassignRole,
  useGrantOverride, useRevokeOverride, useUserEffectivePermissions,
} from '../hooks';
import type { EffectivePermission } from '../hooks';
import { subRolesFor } from '../constants';

const EMPTY_EFFECTIVE_PERMISSIONS: EffectivePermission[] = [];

type RemovalTarget =
  | { kind: 'role'; code: string; label: string }
  | { kind: 'grant'; code: string };

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { data: user, isLoading, error, refetch } = useUser(id);
  const roles = useRoles();
  const toggleStatus = useToggleUserStatus();
  const assignRole = useAssignRole();
  const unassignRole = useUnassignRole();
  const grantOverride = useGrantOverride();
  const revokeOverride = useRevokeOverride();

  const [pickedRole, setPickedRole] = useState('');
  const [pickedSubRole, setPickedSubRole] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [permissionCode, setPermissionCode] = useState('');
  const [permissionReason, setPermissionReason] = useState('');
  const [removalTarget, setRemovalTarget] = useState<RemovalTarget | null>(null);
  const [removalReason, setRemovalReason] = useState('');
  const removalPending = unassignRole.isPending || revokeOverride.isPending;
  const userId = user?.id;

  const requestRemoval = (target: RemovalTarget) => {
    setRemovalReason('');
    setRemovalTarget(target);
  };

  const closeRemoval = (open: boolean) => {
    if (!open && !removalPending) {
      setRemovalTarget(null);
      setRemovalReason('');
    }
  };

  const submitRemoval = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = removalTarget;
    const normalizedReason = removalReason.trim();
    if (!target || !userId || normalizedReason.length < 3) return;

    if (target.kind === 'role') {
      unassignRole.mutate(
        { userId, roleCode: target.code, reason: normalizedReason },
        {
          onSuccess: () => {
            toast.success('Role removed', target.label);
            setRemovalTarget(null);
            setRemovalReason('');
          },
          onError: (err) => {
            toast.error('Could not remove role', err.message);
          },
        },
      );
      return;
    }

    if (!isPermission(target.code)) {
      toast.error('Unknown permission', 'This grant cannot be revoked because its code is invalid.');
      return;
    }
    revokeOverride.mutate(
      { userId, permission: target.code, reason: normalizedReason },
      {
        onSuccess: () => {
          toast.success('Grant revoked', target.code);
          setRemovalTarget(null);
          setRemovalReason('');
        },
        onError: (err) => {
          toast.error('Could not revoke grant', err.message);
        },
      },
    );
  };

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-4" />
        <Skeleton className="h-4 w-96 mb-8" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load this user"
          message={error.message}
          onRetry={() => { void refetch(); }}
        />
      </PageWrapper>
    );
  }
  if (!user) {
    return (
      <PageWrapper>
        <EmptyState
          title="User not found"
          description="The user may have been removed."
          action={<Button variant="secondary" onClick={() => nav('/identity/users')}>Back to users</Button>}
        />
      </PageWrapper>
    );
  }

  const availableRoles = (roles.data ?? []).filter(
    (r) => !user.roles.some((ur) => ur.role_code === r.code) && r.code !== 'super_admin',
  );
  const showSubRolePicker = pickedRole && subRolesFor(pickedRole);

  return (
    <PageWrapper>
      <PageHeader
        title={user.full_name ?? '(no name)'}
        subtitle={user.email}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Identity', to: '/identity/users' },
          { label: 'Users', to: '/identity/users' },
          { label: user.full_name ?? 'User' },
        ]}
        actions={
          <Can permission="identity.user.disable">
            <ActionButton
              permission="identity.user.disable"
              onClick={() => {
                toggleStatus.mutate(
                  { userId: user.id, disable: user.status !== 'disabled' },
                  {
                    onSuccess: () =>
                      toast.success(
                        user.status === 'disabled' ? 'User enabled' : 'User disabled',
                        user.email,
                      ),
                  },
                );
              }}
            >
              {user.status === 'disabled' ? 'Enable' : 'Disable'}
            </ActionButton>
          </Can>
        }
      />

      <DetailLayout
        main={
          <>
            <Can permission="identity.role.read">
              <section className="bg-paper-raised border border-line rounded-md p-5">
                <h2 className="text-h4 font-display text-ink mb-4">Roles</h2>
                {user.roles.length === 0 ? (
                  <p className="text-small text-ink-muted">No roles assigned.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {user.roles.map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between gap-3 py-2 border-t border-line first:border-t-0 first:pt-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ShieldCheck size={16} className="text-petrol shrink-0" />
                          <span className="text-small text-ink">{r.role_name}</span>
                          {r.sub_role ? (
                            <StampBadge tone="draft">{r.sub_role}</StampBadge>
                          ) : null}
                        </div>
                        <Can permission="identity.role.manage">
                          <ActionButton
                            permission="identity.role.manage"
                            onClick={() => {
                              requestRemoval({
                                kind: 'role',
                                code: r.role_code,
                                label: r.role_name,
                              });
                            }}
                            className="text-small"
                          >
                            <Trash size={14} weight="bold" />
                            Remove
                          </ActionButton>
                        </Can>
                      </li>
                    ))}
                  </ul>
                )}

                <Can permission="identity.role.manage">
                  <Separator className="my-4" />
                  <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      assignRole.mutate(
                        { userId: user.id, roleCode: pickedRole, subRole: pickedSubRole, reason },
                        {
                          onSuccess: () => {
                            toast.success('Role assigned', pickedRole);
                            setPickedRole('');
                            setPickedSubRole(null);
                            setReason('');
                          },
                          onError: (err) => toast.error('Could not assign', err.message),
                        },
                      );
                    }}
                  >
                    <Field label="Add role" required className="flex-1 min-w-[180px]">
                      <Select
                        value={pickedRole}
                        onValueChange={(v) => { setPickedRole(v); setPickedSubRole(null); }}
                        required
                        options={[
                          { value: '', label: 'Choose…' },
                          ...availableRoles.map((r) => ({ value: r.code, label: r.name })),
                        ]}
                      />
                    </Field>
                    {showSubRolePicker ? (
                      <Field label="Sub-role" className="w-40">
                        <Select
                          value={pickedSubRole ?? ''}
                          onValueChange={(v) => setPickedSubRole(v || null)}
                          options={[
                            { value: '', label: '—' },
                            ...subRolesFor(pickedRole)!.map((s) => ({ value: s, label: s })),
                          ]}
                        />
                      </Field>
                    ) : null}
                    <Field label="Reason" hint="At least 3 characters." required className="w-full sm:w-48">
                      <Input
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        minLength={3}
                        required
                      />
                    </Field>
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={assignRole.isPending}
                    >
                      <Plus size={16} weight="bold" />
                      Assign
                    </Button>
                  </form>
                </Can>
              </section>
            </Can>

            <Can permission="identity.permission.read">
              <section className="bg-paper-raised border border-line rounded-md p-5">
                <h2 className="text-h4 font-display text-ink mb-4">Direct permission overrides</h2>
                <p className="text-caption text-ink-muted mb-4">
                  Additive grants extend role permissions; revokes subtract. Roles remain the source of truth.
                </p>
                {user.permission_grants.length + user.permission_revokes.length === 0 ? (
                  <p className="text-small text-ink-muted">No direct overrides.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {user.permission_grants.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-3 py-1.5">
                        <span className="font-mono text-small text-state-ok">+ {g.permission_code}</span>
                        <ActionButton
                          permission="identity.permission.grant"
                          className="text-small"
                          onClick={() => {
                            requestRemoval({ kind: 'grant', code: g.permission_code });
                          }}
                        >
                          Revoke
                        </ActionButton>
                      </li>
                    ))}
                    {user.permission_revokes.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 py-1.5">
                        <span className="font-mono text-small text-state-danger">− {r.permission_code}</span>
                        <span className="text-caption text-ink-muted truncate">{r.reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Can permission="identity.permission.grant">
                  <Separator className="my-4" />
                  <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const code = permissionCode.trim();
                      if (!isPermission(code)) {
                        toast.error('Unknown permission', 'Enter a permission from the catalog.');
                        return;
                      }
                      grantOverride.mutate(
                        { userId: user.id, permission: code, reason: permissionReason },
                        {
                          onSuccess: () => {
                            toast.success('Granted', code);
                            setPermissionCode('');
                            setPermissionReason('');
                          },
                          onError: (err) => toast.error('Could not grant', err.message),
                        },
                      );
                    }}
                  >
                    <Field label="Grant permission" required className="flex-1 min-w-[220px]">
                      <Input
                        value={permissionCode}
                        onChange={(e) => setPermissionCode(e.target.value)}
                        placeholder="e.g. finance.invoice.read"
                        className="font-mono"
                        required
                      />
                    </Field>
                    <Field label="Reason" hint="At least 3 characters." required className="flex-1 min-w-[180px]">
                      <Input
                        value={permissionReason}
                        onChange={(e) => setPermissionReason(e.target.value)}
                        minLength={3}
                        required
                      />
                    </Field>
                    <Button
                      type="submit"
                      variant="secondary"
                      size="md"
                      loading={grantOverride.isPending}
                    >
                      Grant
                    </Button>
                  </form>
                </Can>
              </section>
            </Can>

            <Can permission="identity.permission.read">
              <EffectivePermissionsSection userId={user.id} />
            </Can>

            <DetailSlots entity="user" entityId={user.id} entityData={user} />
          </>
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="flex items-center gap-3 mb-4">
                <Avatar name={user.full_name ?? user.email} seed={user.id} size={48} />
                <div className="min-w-0">
                  <div className="text-small font-medium text-ink truncate">
                    {user.full_name ?? '(no name)'}
                  </div>
                  <div className="text-caption text-ink-muted truncate">{user.email}</div>
                </div>
              </div>
              <dl className="flex flex-col gap-2 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Status</dt>
                  <dd>
                    <StampBadge
                      tone={
                        user.status === 'active' ? 'success'
                        : user.status === 'invited' ? 'warning'
                        : 'danger'
                      }
                    >
                      {user.status}
                    </StampBadge>
                  </dd>
                </div>
                <Can permission="identity.role.read">
                  <div className="flex items-center justify-between">
                    <dt className="text-caption text-ink-muted">Roles</dt>
                    <dd className="text-ink">{user.roles.length}</dd>
                  </div>
                </Can>
                <Can permission="identity.permission.read">
                  <div className="flex items-center justify-between">
                    <dt className="text-caption text-ink-muted">Overrides</dt>
                    <dd className="text-ink">
                      {user.permission_grants.length + user.permission_revokes.length}
                    </dd>
                  </div>
                </Can>
              </dl>
              <RuledRule className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Created</div>
                <div className="text-ink">
                  {new Date(user.created_at).toLocaleDateString()}
                </div>
              </div>
              <div className="text-caption text-ink-muted mt-2">
                <div>User ID</div>
                <div className="font-mono text-ink truncate">{user.id}</div>
              </div>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-2">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                <li><Link to="/identity/audit" className="text-petrol hover:underline">View audit log</Link></li>
                <li><Link to="/identity/roles" className="text-petrol hover:underline">Manage roles</Link></li>
                <li><Link to="/identity/permissions" className="text-petrol hover:underline">Permission catalog</Link></li>
              </ul>
            </section>
          </>
        }
      />
      <Modal
        open={removalTarget !== null}
        onOpenChange={closeRemoval}
        title={removalTarget?.kind === 'role' ? 'Remove role?' : 'Revoke permission grant?'}
        {...(removalTarget
          ? {
              description:
                removalTarget.kind === 'role'
                  ? `Remove ${removalTarget.label} from this user.`
                  : `Revoke the direct grant for ${removalTarget.code}.`,
            }
          : {})}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => closeRemoval(false)}
              disabled={removalPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="user-removal-form"
              variant="destructive"
              loading={removalPending}
              disabled={removalReason.trim().length < 3}
            >
              {removalTarget?.kind === 'role' ? 'Remove role' : 'Revoke grant'}
            </Button>
          </>
        }
      >
        <form id="user-removal-form" onSubmit={submitRemoval}>
          <Field label="Reason" hint="At least 3 characters." required>
            <Input
              value={removalReason}
              onChange={(event) => setRemovalReason(event.target.value)}
              minLength={3}
              required
              autoFocus
            />
          </Field>
        </form>
      </Modal>
    </PageWrapper>
  );
}

function EffectivePermissionsSection({ userId }: { userId: string }) {
  const { data, isLoading, error, refetch } = useUserEffectivePermissions(userId);
  const perms = data ?? EMPTY_EFFECTIVE_PERMISSIONS;

  const grouped = useMemo(() => {
    const map = new Map<string, EffectivePermission[]>();
    for (const permission of perms) {
      const items = map.get(permission.domain) ?? [];
      items.push(permission);
      map.set(permission.domain, items);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [perms]);

  if (isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-32 w-full" />
      </section>
    );
  }

  if (error) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h4 font-display text-ink mb-4">Effective permissions</h2>
        <ErrorState
          title="Couldn't load effective permissions"
          message={error.message}
          onRetry={() => { void refetch(); }}
        />
      </section>
    );
  }

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <details>
        <summary className="cursor-pointer flex items-center justify-between">
          <span role="heading" aria-level={2} className="text-h4 font-display text-ink">
            Effective permissions
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
              ({perms.length})
            </span>
          </span>
          <span className="text-caption text-ink-muted">Click to expand</span>
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          {grouped.length === 0 ? (
            <p className="text-small text-ink-muted">
              This user has no effective permissions.
            </p>
          ) : (
            grouped.map(([domain, items]) => (
              <div key={domain}>
                <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-2">
                  {domain}
                </div>
                <ul className="flex flex-col gap-1">
                  {items.map((permission) => (
                    <li
                      key={permission.code}
                      className="flex items-baseline justify-between gap-2 text-caption"
                    >
                      <span className="font-mono text-ink">{permission.code}</span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {permission.is_super_bypass ? (
                          <span className="text-state-warn">super_admin</span>
                        ) : permission.is_direct_grant ? (
                          <span className="text-state-ok">direct grant</span>
                        ) : (
                          permission.source_roles.map((role) => (
                            <span key={role} className="text-ink-muted">
                              {role}
                            </span>
                          ))
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </details>
    </section>
  );
}