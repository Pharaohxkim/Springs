import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SettingsLayout from './SettingsLayout';

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
}));

vi.mock('@/foundation/settings', () => ({
  getSettingsSections: () => [
    {
      id: 'profile',
      label: 'Profile',
      permission: null,
      component: () => <p>Profile settings content</p>,
    },
    {
      id: 'private',
      label: 'Private',
      permission: 'identity.role.read',
      component: () => <p>Private settings content</p>,
    },
  ],
}));

vi.mock('@/foundation/permissions/useMyPermissions', () => ({
  permissionIsGranted: (permissions: string[] | undefined, permission: string) =>
    permissions?.includes(permission) ?? false,
  useMyPermissions: () => ({
    data: mocks.permissions,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

function renderSettings(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/settings/:section" element={<SettingsLayout />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SettingsLayout', () => {
  beforeEach(() => {
    mocks.permissions = [];
  });

  it('redirects away from sections the current user cannot access', () => {
    renderSettings('/settings/private');

    expect(screen.getByText('Profile settings content')).toBeInTheDocument();
    expect(screen.queryByText('Private settings content')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: 'Private' })).not.toBeInTheDocument();
  });

  it('shows accessible settings sections as pill navigation links', () => {
    mocks.permissions = ['identity.role.read'];
    renderSettings('/settings/private');

    expect(screen.getByText('Private settings content')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Private' })).toHaveAttribute('aria-current', 'page');
  });
});
