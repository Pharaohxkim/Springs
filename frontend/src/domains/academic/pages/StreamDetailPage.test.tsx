import { render, screen } from '@testing-library/react';
import type { ReactNode, MouseEvent } from 'react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import StreamDetailPage from './StreamDetailPage';

const mocks = vi.hoisted(() => ({
  setActive: vi.fn<
    (
      args: { streamId: string; isActive: boolean },
      callbacks: {
        onSuccess?: () => void;
        onError?: (error: Error) => void;
      },
    ) => void
  >(),
}));

vi.mock('../hooks', () => ({
  useStream: () => ({
    data: {
      id: 'stream-1',
      year_id: 'year-1',
      year_name: 'Academic Year 2025',
      grade_id: 'grade-1',
      grade_name: 'Grade 1',
      name: 'Grade 1 · A',
      capacity: 30,
      class_teacher_id: null,
      class_teacher_name: null,
      is_active: true,
      created_at: '2025-01-01T00:00:00Z',
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdateStream: () => ({ mutate: vi.fn(), isPending: false }),
  useSetStreamActive: () => ({ mutate: mocks.setActive, isPending: false }),
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: () => ({ allowed: true, loading: false }),
  ActionButton: ({
    children,
    onClick,
    disabled,
  }: {
    children: ReactNode;
    onClick: (event: MouseEvent<HTMLButtonElement>) => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock('@/foundation/slots', () => ({
  DetailSlots: () => null,
}));

vi.mock('../components/ClassTeacherPicker', () => ({
  ClassTeacherPicker: () => null,
}));

function renderStreamDetail() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/academic/streams/stream-1']}>
        <Routes>
          <Route path="/academic/streams/:id" element={<StreamDetailPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('StreamDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('surfaces failures when changing stream status', async () => {
    const user = userEvent.setup();
    mocks.setActive.mockImplementation((_args, callbacks) => {
      callbacks.onError?.(new Error('Network unavailable'));
    });

    renderStreamDetail();
    await user.click(screen.getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText('Could not update stream')).toBeInTheDocument();
    expect(screen.getByText('Network unavailable')).toBeInTheDocument();
  });
});
