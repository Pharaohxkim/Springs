import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import StreamTimetableViewPage from './StreamTimetableViewPage';

const mocks = vi.hoisted(() => ({
  scope: {
    is_admin: false,
    is_scoped: true,
    is_self_only: true,
    stream_ids: [],
    class_teacher_stream_ids: [],
    subject_teacher_stream_ids: [],
    student_ids: [],
    subject_ids: [],
    staff_record_id: null,
    role_labels: ['Student'],
    display_name: 'Test Student',
  },
  scopeLoading: false,
  permissionsLoading: false,
  canReadWorkload: false,
  canReadAllWorkloads: false,
  useStreamTimetable: vi.fn(),
  useStreamTimetableHistory: vi.fn(),
}));

vi.mock('@/foundation/session', () => ({
  useMyScope: () => ({
    scope: mocks.scope,
    isLoading: mocks.scopeLoading,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/foundation/permissions', () => ({
  useCan: (permission: string) => ({
    allowed: permission === 'teaching.workload.read'
      ? mocks.canReadWorkload
      : mocks.canReadAllWorkloads,
    loading: mocks.permissionsLoading,
  }),
}));

vi.mock('../../hooks', () => ({
  useStreamTimetable: mocks.useStreamTimetable,
  useStreamTimetableHistory: mocks.useStreamTimetableHistory,
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/teaching/timetable/view/stream-1']}>
      <Routes>
        <Route path="/teaching/timetable/view/:id" element={<StreamTimetableViewPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('StreamTimetableViewPage', () => {
  beforeEach(() => {
    mocks.scope = {
      ...mocks.scope,
      role_labels: ['Student'],
    };
    mocks.scopeLoading = false;
    mocks.permissionsLoading = false;
    mocks.canReadWorkload = false;
    mocks.canReadAllWorkloads = false;
    mocks.useStreamTimetable.mockReset();
    mocks.useStreamTimetableHistory.mockReset();
    mocks.useStreamTimetable.mockReturnValue({
      data: {
        stream: { name: 'Grade 3 · A', grade_name: 'Grade 3', year_name: 'Academic Year 2025' },
        version: null,
        slots: [],
        template: null,
      },
      isLoading: false,
      error: null,
    });
    mocks.useStreamTimetableHistory.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
  });

  it('does not request timetable history for a student without workload access', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Timetable not yet published' })).toBeInTheDocument();
    expect(mocks.useStreamTimetableHistory).toHaveBeenCalledWith(undefined);
  });

  it('does not request timetable history for a guardian without workload access', () => {
    mocks.scope = { ...mocks.scope, role_labels: ['Guardian'] };

    renderPage();

    expect(mocks.useStreamTimetableHistory).toHaveBeenCalledWith(undefined);
  });

  it('loads timetable history for roles allowed by the history RPC', () => {
    mocks.scope = { ...mocks.scope, role_labels: ['Class Teacher'] };

    renderPage();

    expect(mocks.useStreamTimetableHistory).toHaveBeenCalledWith('stream-1');
  });

  it('waits for role scope before requesting timetable history', () => {
    mocks.scopeLoading = true;

    renderPage();

    expect(mocks.useStreamTimetableHistory).toHaveBeenCalledWith(undefined);
  });
});
