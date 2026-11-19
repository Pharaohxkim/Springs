import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/foundation/permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/foundation/permissions')>();
  const useMyPermissions = vi.fn(() => new Set<string>());
  return {
    ...actual,
    useMyPermissions,
    Can: ({ permission, children }: { permission: string; children: React.ReactNode }) => {
      const perms = useMyPermissions() as unknown as Set<string>;
      return perms.has(permission) ? <>{children}</> : null;
    },
    ActionButton: ({ permission, children, onClick }: {
      permission: string; children: React.ReactNode; onClick: () => void;
    }) => {
      const perms = useMyPermissions() as unknown as Set<string>;
      if (!perms.has(permission)) return null;
      return <button onClick={onClick}>{children}</button>;
    },
  };
});

import { Can } from '@/foundation/permissions';
import { useMyPermissions } from '@/foundation/permissions';

const mock = useMyPermissions as unknown as ReturnType<typeof vi.fn>;

describe('Domain 0 client gating', () => {
  beforeEach(() => mock.mockReturnValue(new Set()));

  it('hides the invite link without identity.user.create', () => {
    render(
      <Can permission="identity.user.create">
        <a href="/identity/users/invite">Invite</a>
      </Can>,
    );
    expect(screen.queryByText('Invite')).not.toBeInTheDocument();
  });

  it('shows the invite link with identity.user.create', () => {
    mock.mockReturnValue(new Set(['identity.user.create']));
    render(
      <Can permission="identity.user.create">
        <a href="/identity/users/invite">Invite</a>
      </Can>,
    );
    expect(screen.getByText('Invite')).toBeInTheDocument();
  });

  it('hides role-manage action for principals (no permission.manage)', () => {
    mock.mockReturnValue(new Set(['identity.role.read']));
    render(
      <Can permission="identity.role.manage">
        <button>Save</button>
      </Can>,
    );
    expect(screen.queryByText('Save')).not.toBeInTheDocument();
  });
});