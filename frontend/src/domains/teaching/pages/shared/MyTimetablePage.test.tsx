import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import MyTimetablePage from './MyTimetablePage';

const mocks = vi.hoisted(() => ({
  canReadAllocations: false,
  permissionsLoading: false,
  useMyTimetable: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: () => ({
    allowed: mocks.canReadAllocations,
    loading: mocks.permissionsLoading,
  }),
}));

vi.mock('../../hooks', () => ({
  useMyTimetable: mocks.useMyTimetable,
}));

function LocationDisplay() {
  const location = useLocation();
  return <output aria-label="Current route">{location.pathname}</output>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/teaching/timetable/me']}>
      <Routes>
        <Route path="/teaching/timetable/me" element={<MyTimetablePage />} />
        <Route path="/teaching/timetable" element={<p>Scoped timetable landing</p>} />
      </Routes>
      <LocationDisplay />
    </MemoryRouter>,
  );
}

describe('MyTimetablePage', () => {
  beforeEach(() => {
    mocks.canReadAllocations = false;
    mocks.permissionsLoading = false;
    mocks.useMyTimetable.mockReset();
  });

  it('redirects readers without teaching allocations to the scoped timetable landing', () => {
    renderPage();

    expect(screen.getByText('Scoped timetable landing')).toBeInTheDocument();
    expect(screen.getByLabelText('Current route')).toHaveTextContent('/teaching/timetable');
    expect(mocks.useMyTimetable).not.toHaveBeenCalled();
  });

  it('waits for permission checks before deciding whether to redirect', () => {
    mocks.permissionsLoading = true;

    renderPage();

    expect(screen.queryByText('Scoped timetable landing')).not.toBeInTheDocument();
    expect(mocks.useMyTimetable).not.toHaveBeenCalled();
  });

  it('keeps the personal teaching timetable for users with allocation access', () => {
    mocks.canReadAllocations = true;
    mocks.useMyTimetable.mockReturnValue({
      data: {
        teacher: { position: 'Class Teacher' },
        week_start: '2026-11-30',
        week_end: '2026-12-05',
        slots: [],
      },
      isLoading: false,
    });

    renderPage();

    expect(screen.getByRole('heading', { name: 'My timetable' })).toBeInTheDocument();
    expect(screen.getByText('No scheduled classes this week')).toBeInTheDocument();
    expect(screen.getByLabelText('Current route')).toHaveTextContent('/teaching/timetable/me');
    expect(mocks.useMyTimetable).toHaveBeenCalledOnce();
  });
});
