import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuardianAccountSection } from './GuardianAccountSection';
import { StudentAccountSection } from './StudentAccountSection';

const mocks = vi.hoisted(() => ({
  candidates: vi.fn(),
  studentCandidates: vi.fn(),
  setAccount: vi.fn<
    (
      args: { guardianId: string; profileId: string | null },
      callbacks: { onSuccess?: () => void; onError?: (error: Error) => void },
    ) => void
  >(),
  setStudentAccount: vi.fn<
    (
      args: { studentId: string; profileId: string | null },
      callbacks: { onSuccess?: () => void; onError?: (error: Error) => void },
    ) => void
  >(),
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../hooks', () => ({
  useGuardianAccountCandidates: mocks.candidates,
  useSetGuardianAccount: () => ({ mutate: mocks.setAccount, isPending: false }),
  useStudentAccountCandidates: mocks.studentCandidates,
  useSetStudentAccount: () => ({ mutate: mocks.setStudentAccount, isPending: false }),
}));

vi.mock('@/foundation/design', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  ConfirmDialog: () => null,
  ErrorState: ({ title }: { title: string }) => <p>{title}</p>,
  Skeleton: () => <div>Loading</div>,
  useToast: () => mocks.toast,
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  ActionButton: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: React.MouseEventHandler<HTMLButtonElement>;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

describe('GuardianAccountSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.candidates.mockReturnValue({
      data: [{ profile_id: 'profile-1', full_name: 'Amina Guardian', email: 'amina@example.org' }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    mocks.studentCandidates.mockReturnValue({
      data: [{ profile_id: 'profile-2', full_name: 'Sam Student', email: 'sam@example.org' }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('links the matching guardian-role Identity account', () => {
    render(
      <MemoryRouter>
        <GuardianAccountSection
          guardianId="guardian-1"
          guardianEmail="amina@example.org"
          profileId={null}
          accountFullName={null}
          accountEmail={null}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Amina Guardian')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Link account' }));
    expect(mocks.setAccount.mock.calls[0]?.[0]).toEqual({
      guardianId: 'guardian-1',
      profileId: 'profile-1',
    });
  });

  it('shows the linked account and does not search for candidates', () => {
    render(
      <MemoryRouter>
        <GuardianAccountSection
          guardianId="guardian-1"
          guardianEmail="amina@example.org"
          profileId="profile-1"
          accountFullName="Amina Guardian"
          accountEmail="amina@example.org"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('amina@example.org')).toBeInTheDocument();
    expect(mocks.candidates).toHaveBeenCalledWith('guardian-1', false);
  });

  it('links an accepted Student-role account to a student record', () => {
    render(
      <MemoryRouter>
        <StudentAccountSection
          studentId="student-1"
          studentEmail="sam@example.org"
          profileId={null}
          accountFullName={null}
          accountEmail={null}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Sam Student')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Link account' }));
    expect(mocks.setStudentAccount.mock.calls[0]?.[0]).toEqual({
      studentId: 'student-1',
      profileId: 'profile-2',
    });
  });
});
