import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { PeopleAdminOverview } from './PeopleAdminOverview';
import { PeopleSettingsSection } from './PeopleSettingsSection';

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  queryOptions: [] as {
    enabled: boolean | undefined;
    queryFn?: () => Promise<unknown>;
  }[],
  rpc: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { enabled?: boolean; queryFn?: () => Promise<unknown> }) => {
    mocks.queryOptions.push({ enabled: options.enabled, queryFn: options.queryFn });
    return {
      data: options.enabled ? 4 : undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
  },
}));

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: mocks.rpc },
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: (permission: string) => ({
    allowed: mocks.permissions.includes(permission),
    loading: false,
  }),
}));

describe('PeopleAdminOverview permissions', () => {
  beforeEach(() => {
    mocks.permissions = ['people.student.read'];
    mocks.queryOptions = [];
    mocks.rpc.mockReset();
  });

  it('only loads and links to categories the user can read', () => {
    render(
      <MemoryRouter>
        <PeopleAdminOverview />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Students/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Alumni/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Guardians/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Staff/ })).not.toBeInTheDocument();
    expect(mocks.queryOptions.map(({ enabled }) => enabled)).toEqual([true, false, false, true]);
  });

  it('uses the permission-checked active-staff count RPC', async () => {
    mocks.permissions = ['people.staff.read'];
    mocks.rpc.mockResolvedValue({ data: 7, error: null });

    render(
      <MemoryRouter>
        <PeopleAdminOverview />
      </MemoryRouter>,
    );

    const staffQuery = mocks.queryOptions[2].queryFn;
    expect(staffQuery).toBeDefined();
    if (!staffQuery) return;

    await expect(staffQuery()).resolves.toBe(7);
    expect(mocks.rpc).toHaveBeenCalledWith('people_count_active_staff');
  });

  it('only shows permitted destinations in People settings', () => {
    render(
      <MemoryRouter>
        <PeopleSettingsSection />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Students' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alumni' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Guardians' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Staff' })).not.toBeInTheDocument();
  });
});
