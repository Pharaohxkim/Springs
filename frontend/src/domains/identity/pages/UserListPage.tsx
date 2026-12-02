import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusIcon, DotsThreeVerticalIcon, ShieldCheckIcon } from '@phosphor-icons/react';
import {
  PageHeader, Button, IconButton, Select, StampBadge, Avatar, ContextMenu,
  RuledRule, useToast,
} from '@/foundation/design';
import { ActionButton, Can, useCan } from '@/foundation/permissions';
import { PageWrapper, SearchInput, DataTable, MobileFAB, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useUsers, useRoles } from '../hooks';
import type { User } from '../types';

function statusTone(status: User['status']): 'success' | 'warning' | 'danger' {
  if (status === 'active') return 'success';
  if (status === 'invited') return 'warning';
  return 'danger';
}

export default function UserListPage() {
  const nav = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [roleCode, setRoleCode] = useState('all');
  const [status, setStatus] = useState('all');
  const { allowed: canReadRoles } = useCan('identity.role.read');

  const { data, isLoading, error, refetch } = useUsers({
    ...(search ? { search } : {}),
    role_code: !canReadRoles || roleCode === 'all' ? null : roleCode,
    status: status === 'all' ? null : status,
  });
  const roles = useRoles(canReadRoles);

  useKeyboardShortcuts({
    n: () => {
      nav('/identity/users/invite');
    },
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasFilters =
    search !== '' || (canReadRoles && roleCode !== 'all') || status !== 'all';

  const roleOptions = [
    { value: 'all', label: 'All roles' },
    ...(roles.data ?? []).map((r) => ({ value: r.code, label: r.name })),
  ];

  const statusOptions = [
    { value: 'all', label: 'Any status' },
    { value: 'active', label: 'Active' },
    { value: 'invited', label: 'Invited' },
    { value: 'disabled', label: 'Disabled' },
  ];

  return (
    <PageWrapper size="wide">
      <PageHeader
        title="Users"
        subtitle="Every staff, guardian, and student account in the school."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Identity' }, { label: 'Users' }]}
        compactOnMobile
        actions={
          <ActionButton
            permission="identity.user.create"
            deniedFallback={null}
            loadingFallback={null}
            variant="primary"
            size="md"
            onClick={() => {
              nav('/identity/users/invite');
            }}
          >
            <PlusIcon size={16} weight="bold" />
            Invite user
          </ActionButton>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:mb-6 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by email or name…"
          className="col-span-2 min-w-0 w-full sm:flex-1 sm:min-w-[220px] sm:max-w-md"
        />
        {canReadRoles ? (
          <div className="min-w-0 sm:w-40">
            <Select
              value={roleCode}
              onValueChange={setRoleCode}
              options={roleOptions}
              aria-label="Filter users by role"
            />
          </div>
        ) : null}
        <div className="min-w-0 sm:w-36">
          <Select
            value={status}
            onValueChange={setStatus}
            options={statusOptions}
            aria-label="Filter users by status"
          />
        </div>
      </div>

      <DataTable
        loading={isLoading}
        error={error}
        onRetry={() => { void refetch(); }}
        rows={items}
        rowKey={(u) => u.id}
        rowLink={(u) => `/identity/users/${u.id}`}
        empty={{
          title: hasFilters ? 'No users match your filters' : 'No users yet',
          description: hasFilters ? 'Try clearing filters.' : 'Invite the first user to get started.',
          action: hasFilters ? (
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setSearch('');
                setRoleCode('all');
                setStatus('all');
              }}
            >
              Clear filters
            </Button>
          ) : (
              <ActionButton
                permission="identity.user.create"
                deniedFallback={null}
                loadingFallback={null}
                variant="primary"
                size="md"
                onClick={() => {
                  nav('/identity/users/invite');
                }}
              >
                Invite user
              </ActionButton>
            ),
        }}
        columns={[
          {
            key: 'name',
            header: 'Name',
            cell: (u: User) => (
              <div className="flex items-center gap-2.5">
                <Avatar name={u.full_name ?? u.email} seed={u.id} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-small text-ink">
                    {u.full_name ?? '(no name)'}
                  </span>
                  <span className="block truncate text-caption text-ink-muted md:hidden">
                    {u.email}
                  </span>
                </span>
              </div>
            ),
          },
          {
            key: 'email',
            header: 'Email',
            cell: (u) => <span className="text-small text-ink-muted">{u.email}</span>,
            hideOnMobile: true,
          },
          ...(canReadRoles ? [{
            key: 'roles',
            header: 'Roles',
            cell: (u: User) => (
              <div className="flex flex-wrap gap-1">
                {u.roles.length === 0 ? (
                  <span className="text-caption text-ink-muted">—</span>
                ) : (
                  u.roles.map((r) => (
                    <StampBadge key={r.id} tone="draft">
                      {r.role_name}
                      {r.sub_role ? ` · ${r.sub_role}` : ''}
                    </StampBadge>
                  ))
                )}
              </div>
            ),
            hideOnMobile: true,
          }] : []),
          {
            key: 'status',
            header: 'Status',
            cell: (u) => <StampBadge tone={statusTone(u.status)}>{u.status}</StampBadge>,
          },
        ]}
        rowActions={(u) => (
          <ContextMenu
            trigger={
              <IconButton
                aria-label={`Actions for ${u.full_name ?? u.email}`}
                title="User actions"
                size="sm"
              >
                <DotsThreeVerticalIcon size={16} weight="bold" />
              </IconButton>
            }
            items={[
              {
                label: 'View profile',
                onSelect: () => {
                  nav(`/identity/users/${u.id}`);
                },
              },
              {
                label: 'Preview as user',
                onSelect: () => {
                  toast.info('Impersonation preview', 'Opens from the user detail page.');
                },
              },
              {
                label: 'Copy email',
                onSelect: () => {
                  void navigator.clipboard.writeText(u.email);
                  toast.success('Copied', u.email);
                },
              },
            ]}
          />
        )}
        footer={
          <>
            <RuledRule className="mb-3" />
            <span>
              {items.length} of {total} users
              {hasFilters ? ' · filtered' : ''}
            </span>
          </>
        }
      />

      <Can permission="identity.user.create">
        <MobileFAB
          onClick={() => {
            nav('/identity/users/invite');
          }}
          icon={<ShieldCheckIcon size={22} weight="fill" />}
          label="Invite user"
        />
      </Can>
    </PageWrapper>
  );
}