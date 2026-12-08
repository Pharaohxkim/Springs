import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import type * as FoundationDesign from '@/foundation/design';
import RoomsListPage from './RoomsListPage';

interface Room {
  id: string;
  name: string;
  capacity: number | null;
  room_type: 'classroom' | 'lab' | 'hall' | 'outdoor' | 'other';
  is_active: boolean;
}

interface SetRoomActiveOptions {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

const mocks = vi.hoisted(() => ({
  rooms: [] as Room[],
  setRoomActive: vi.fn<(args: { roomId: string; isActive: boolean }, options?: SetRoomActiveOptions) => void>(),
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/foundation/design', async (importOriginal) => {
  const actual = await importOriginal<typeof FoundationDesign>();
  return { ...actual, useToast: () => mocks.toast };
});

vi.mock('@/foundation/permissions', () => ({
  ActionButton: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
    <button type="button" onClick={onClick}>{children}</button>
  ),
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
  useCan: () => ({ allowed: true }),
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../../hooks', () => ({
  useTimetableRooms: () => ({ data: mocks.rooms, isLoading: false }),
  useSetRoomActive: () => ({ mutate: mocks.setRoomActive, isPending: false }),
}));

vi.mock('../../components/timetable/RoomFormDrawer', () => ({
  RoomFormDrawer: () => null,
}));

describe('RoomsListPage', () => {
  beforeEach(() => {
    mocks.rooms = [{
      id: 'room-1',
      name: 'Test room',
      capacity: null,
      room_type: 'classroom',
      is_active: true,
    }];
    mocks.setRoomActive.mockReset();
  });

  it('requires confirmation before deactivating a room', () => {
    render(
      <MemoryRouter>
        <RoomsListPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(screen.getByRole('dialog', { name: 'Deactivate Test room?' })).toBeInTheDocument();
    expect(mocks.setRoomActive).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.setRoomActive).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate room' }));
    expect(mocks.setRoomActive.mock.calls[0]?.[0]).toEqual({ roomId: 'room-1', isActive: false });
  });

  it('offers reactivation for inactive rooms', () => {
    mocks.rooms = [{
      id: 'room-1',
      name: 'Test room',
      capacity: null,
      room_type: 'classroom',
      is_active: false,
    }];
    render(
      <MemoryRouter>
        <RoomsListPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reactivate' }));
    expect(mocks.setRoomActive.mock.calls[0]?.[0]).toEqual({ roomId: 'room-1', isActive: true });
  });
});
