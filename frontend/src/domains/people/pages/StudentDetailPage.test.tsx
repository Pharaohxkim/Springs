import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/students';
import type { StudentDetail } from '../types';
import StudentDetailPage from './StudentDetailPage';

vi.mock('../api/students', () => ({
  getStudent: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/foundation/slots', () => ({
  DetailSlots: () => null,
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
  DetailLayout: ({ main, sidebar }: { main: ReactNode; sidebar: ReactNode }) => (
    <>
      {main}
      {sidebar}
    </>
  ),
  useKeyboardShortcuts: vi.fn(),
}));

vi.mock('../components/GuardiansTab', () => ({
  GuardiansTab: () => <p>Guardian list panel</p>,
}));

vi.mock('../components/SiblingsSection', () => ({
  SiblingsSection: () => null,
}));

vi.mock('../components/StreamHistoryTimeline', () => ({
  StreamHistoryTimeline: () => null,
}));

vi.mock('../components/TransferDrawer', () => ({
  TransferDrawer: () => null,
}));

vi.mock('../components/ChangeStatusDrawer', () => ({
  ChangeStatusDrawer: () => null,
}));

const student: StudentDetail = {
  id: 'student-1',
  admission_number: 'SSA-2026-001',
  first_name: 'Angel',
  last_name: 'Wanjeri',
  other_names: null,
  full_name: 'Angel Wanjeri',
  date_of_birth: '2013-09-05',
  age: 13,
  gender: 'female',
  nationality: 'Kenyan',
  religion: null,
  photo_url: null,
  phone: null,
  email: null,
  address: {
    line: null,
    city: null,
    county: null,
    postal_code: null,
  },
  status: 'active',
  enrolled_on: '2026-01-01',
  exited_on: null,
  exit_reason: null,
  medical_alert: false,
  medical_notes: null,
  medical_notes_visible: false,
  previous_school: null,
  transfer_certificate_url: null,
  current_stream: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function renderStudentDetail() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/people/students/student-1']}>
        <Routes>
          <Route path="/people/students/:id" element={<StudentDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StudentDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getStudent).mockResolvedValue(student);
  });

  it('exposes and supports keyboard navigation to the guardians tab', async () => {
    renderStudentDetail();

    const overviewTab = await screen.findByRole('tab', { name: 'Overview' });
    const guardiansTab = screen.getByRole('tab', { name: 'Guardians' });
    expect(overviewTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(guardiansTab);
    expect(guardiansTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Guardian list panel');

    fireEvent.keyDown(guardiansTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
  });
});
