import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/guardians';
import type { GuardianLink } from '../types';
import { GuardiansTab } from './GuardiansTab';
import { ToastProvider } from '@/foundation/design';

vi.mock('../api/guardians', () => ({
  listStudentGuardians: vi.fn(),
  setGuardianLinkFlags: vi.fn(),
  unlinkGuardian: vi.fn(),
}));

vi.mock('@/foundation/permissions/useMyPermissions', () => ({
  useCan: () => ({ allowed: true, loading: false }),
}));

vi.mock('./LinkGuardianDrawer', () => ({
  LinkGuardianDrawer: () => null,
}));

const guardianLink: GuardianLink = {
  link_id: 'link-1',
  guardian_id: 'guardian-1',
  guardian_full_name: 'Robin Karanja',
  guardian_primary_phone: '0700000000',
  guardian_secondary_phone: null,
  guardian_email: null,
  relationship: 'mother',
  is_primary: false,
  is_emergency: false,
  can_pickup: false,
  has_custody: false,
  notes: null,
  linked_at: '2026-01-01T00:00:00Z',
};

function renderWithClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <GuardiansTab studentId="student-1" />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('GuardiansTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.listStudentGuardians).mockResolvedValue([guardianLink]);
    vi.mocked(api.setGuardianLinkFlags).mockResolvedValue();
    vi.mocked(api.unlinkGuardian).mockResolvedValue();
  });

  it('maps guardian link flags to the API field names', async () => {
    renderWithClient();

    fireEvent.click(await screen.findByRole('button', { name: 'No pickup' }));

    await waitFor(() => {
      expect(api.setGuardianLinkFlags).toHaveBeenCalledWith({
        studentId: 'student-1',
        guardianId: 'guardian-1',
        canPickup: true,
      });
    });
  });

  it('offers a prominent call action for the primary guardian, or first available guardian', async () => {
    renderWithClient();

    const callAction = await screen.findByRole('link', { name: 'Call guardian Robin Karanja' });
    expect(callAction).toHaveAttribute('href', 'tel:0700000000');
  });

  it('prefers the primary guardian when choosing who to call', async () => {
    vi.mocked(api.listStudentGuardians).mockResolvedValue([
      guardianLink,
      {
        ...guardianLink,
        link_id: 'link-2',
        guardian_id: 'guardian-2',
        guardian_full_name: 'Primary Guardian',
        guardian_primary_phone: '+254 711 222 333',
        is_primary: true,
      },
    ]);

    renderWithClient();

    const callAction = await screen.findByRole('link', {
      name: 'Call primary guardian Primary Guardian',
    });
    expect(callAction).toHaveAttribute('href', 'tel:+254711222333');
  });

  it('confirms unlinking in-app before sending the mutation', async () => {
    renderWithClient();

    fireEvent.click(await screen.findByRole('button', { name: 'Unlink' }));

    expect(screen.getByRole('dialog', { name: 'Unlink guardian?' })).toHaveTextContent(
      'Robin Karanja will no longer be linked to this student.',
    );
    expect(api.unlinkGuardian).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Unlink guardian' }));

    await waitFor(() => {
      expect(api.unlinkGuardian).toHaveBeenCalledWith('student-1', 'guardian-1');
    });
  });

  it('shows a retryable error instead of an empty guardians state', async () => {
    vi.mocked(api.listStudentGuardians)
      .mockRejectedValueOnce(new Error('Permission denied'))
      .mockResolvedValueOnce([]);

    renderWithClient();

    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied');
    expect(screen.queryByText('No guardians linked yet.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No guardians linked yet.')).toBeInTheDocument();
    expect(api.listStudentGuardians).toHaveBeenCalledTimes(2);
  });
});
