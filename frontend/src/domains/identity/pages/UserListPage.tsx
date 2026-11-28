import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, DotsThreeVerticalIcon, ShieldCheck } from '@phosphor-icons/react';
import {
  PageHeader, Button, IconButton, Select, StampBadge, Avatar, ContextMenu,
  RuledRule, useToast,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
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

  const { data, isLoading, error, refetch } = useUsers({
    ...(search ? { search } : {}),
    role_code: roleCode === 'all' ? null : roleCode,
    status: status === 'all' ? null : status,
  });
  const roles = useRoles();

  useKeyboardShortcuts({
    n: () => nav('/identity/users/invite'),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasFilters = search !== '' || roleCode !== 'all' || status !== 'all';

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
    <PageWrapper>
      <PageHeader
        title="Users"
        subtitle="Every staff, guardian, and student account in the school."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Identity' }, { label: 'Users' }]}
        actions={
          <Can permission="identity.user.create">
            <Button variant="primary" size="md" onClick={() => nav('/identity/users/invite')}>
              <Plus size={16} weight="bold" />
              Invite user
            </Button>
          </Can>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by email or name…"
        />
        <div className="w-40">
          <Select
            value={roleCode}
            onValueChange={setRoleCode}
            options={roleOptions}
            aria-label="Filter users by role"
          />
        </div>
        <div className="w-36">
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
              <Can permission="identity.user.create">
                <Button variant="primary" size="md" onClick={() => nav('/identity/users/invite')}>
                  Invite user
                </Button>
              </Can>
            ),
        }}
        columns={[
          {
            key: 'name',
            header: 'Name',
            cell: (u) => (
              <div className="flex items-center gap-2.5">
                <Avatar name={u.full_name ?? u.email} seed={u.id} size={32} />
                <span className="text-small text-ink truncate">
                  {u.full_name ?? '(no name)'}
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
          {
            key: 'roles',
            header: 'Roles',
            cell: (u) => (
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
          },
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
              { label: 'View profile', onSelect: () => nav(`/identity/users/${u.id}`) },
              {
                label: 'Preview as user',
                onSelect: () => toast.info('Impersonation preview', 'Opens from the user detail page.'),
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
          onClick={() => nav('/identity/users/invite')}
          icon={<ShieldCheck size={22} weight="fill" />}
          label="Invite user"
        />
      </Can>
    </PageWrapper>
  );
}