import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { PeopleAdminOverview } from './PeopleAdminOverview';
import { PeopleSettingsSection } from './PeopleSettingsSection';

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  queryOptions: [] as { enabled: boolean | undefined }[],
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { enabled?: boolean }) => {
    mocks.queryOptions.push({ enabled: options.enabled });
    return {
      data: options.enabled ? 4 : undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
  },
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
