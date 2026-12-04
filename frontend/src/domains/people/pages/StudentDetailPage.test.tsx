import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/foundation/design';
import * as api from '../api/students';
import type { StudentDetail } from '../types';
import StudentDetailPage from './StudentDetailPage';

const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));

vi.mock('../api/students', () => ({
  getStudent: vi.fn(),
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
  useCan: (permission: string) => ({ allowed: permissions.has(permission), loading: false }),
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
  profile_id: null,
  account_full_name: null,
  account_email: null,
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

function LocationSearch() {
  const location = useLocation();
  return <output data-testid="location-search">{location.search}</output>;
}

function renderStudentDetail(initialEntry = '/people/students/student-1') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ToastProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <LocationSearch />
          <Routes>
            <Route path="/people/students/:id" element={<StudentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ToastProvider>,
  );
}

describe('StudentDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissions.clear();
    permissions.add('people.guardian.read');
    vi.mocked(api.getStudent).mockResolvedValue(student);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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

  it('keeps the selected section in the URL', async () => {
    renderStudentDetail();

    fireEvent.click(await screen.findByRole('tab', { name: 'Guardians' }));
    expect(screen.getByTestId('location-search')).toHaveTextContent('?section=guardians');
  });

  it('restores a section opened directly from its URL', async () => {
    renderStudentDetail('/people/students/student-1?section=history');
    expect(await screen.findByRole('tab', { name: 'History' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('shows a compact mobile snapshot using the student record details', async () => {
    renderStudentDetail();

    const snapshot = await screen.findByRole('region', { name: 'Student snapshot' });
    expect(within(snapshot).getByText('13 years')).toBeInTheDocument();
    expect(within(snapshot).getByText('Grade')).toBeInTheDocument();
    expect(within(snapshot).getByText('Status')).toBeInTheDocument();
    expect(snapshot).toHaveClass('lg:hidden');
  });

  it('shows the compact identity header after the profile banner scrolls out of view', async () => {
    const observers: ((isIntersecting: boolean) => void)[] = [];
    const observerOptions: IntersectionObserverInit[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private callback: IntersectionObserverCallback;
        private target: Element | null = null;

        constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          this.callback = callback;
          observerOptions.push(options ?? {});
          observers.push((isIntersecting) => {
            const target = this.target;
            if (!target) return;
            this.callback(
              [{ isIntersecting, target } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            );
          });
        }

        observe(target: Element) {
          this.target = target;
        }

        disconnect() {
          this.target = null;
        }
      },
    );

    renderStudentDetail();
    expect(await screen.findByText('Student record')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Angel Wanjeri' })).toHaveLength(1);
    expect(observerOptions[0]).toMatchObject({ rootMargin: '-48px 0px 0px 0px' });

    const compactHeader = screen
      .getByRole('tablist', { name: 'Student record sections' })
      .parentElement?.querySelector('[aria-hidden="true"]');
    expect(compactHeader).toHaveClass('grid-rows-[0fr]');

    act(() => {
      observers[0]?.(false);
    });

    expect(screen.getAllByRole('heading', { name: 'Angel Wanjeri' })).toHaveLength(2);
    expect(compactHeader).toHaveClass('grid-rows-[1fr]');

    act(() => {
      observers[0]?.(true);
    });

    expect(screen.getAllByRole('heading', { name: 'Angel Wanjeri' })).toHaveLength(1);
  });

  it('shows the combined grade and stream label only once in the profile header', async () => {
    vi.mocked(api.getStudent).mockResolvedValue({
      ...student,
      current_stream: {
        id: 'stream-1',
        name: 'Grade 1 · A',
        grade_id: 'grade-1',
        grade_name: 'Grade 1',
        year_id: 'year-1',
        year_name: '2026',
      },
    });

    renderStudentDetail();

    const profileHeader = (await screen.findByText('Student record')).closest('header');
    expect(profileHeader).toHaveTextContent('Grade 1 · A');
    expect(profileHeader).not.toHaveTextContent('Grade 1 · Grade 1 · A');
  });
});
