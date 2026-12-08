import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode, Ref } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StaffListPage from './StaffListPage';
import type { StaffListItem } from '../types';

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
  useStaffInfinite: vi.fn(),
  useMediaQuery: vi.fn(() => false),
}));

vi.mock('../hooks', () => ({
  useStaffDepartments: () => ({ data: [], isLoading: false }),
  useStaffInfinite: mocks.useStaffInfinite,
}));

vi.mock('@/foundation/permissions', () => ({
  Can: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/domains/_shared/ui', () => ({
  PageWrapper: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  SearchInput: ({
    value,
    onChange,
    placeholder,
    inputRef,
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    inputRef?: Ref<HTMLInputElement>;
  }) => (
    <input
      ref={inputRef}
      aria-label={placeholder}
      placeholder={placeholder}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  ),
  useMediaQuery: mocks.useMediaQuery,
  useKeyboardShortcuts: vi.fn(),
  MobileFAB: () => null,
}));

vi.mock('../components/StaffPreview', () => ({
  StaffPreview: ({ staffId }: { staffId: string }) => (
    <div data-testid="staff-preview">{staffId}</div>
  ),
}));

describe('StaffListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useStaffInfinite.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Backend unavailable'),
      hasNextPage: false,
      refetch: mocks.refetch,
      fetchNextPage: vi.fn(),
    });
  });

  it('shows a retryable load error instead of an empty-list message', () => {
    render(
      <MemoryRouter>
        <StaffListPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Backend unavailable');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('No staff records yet')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1, name: 'Staff' })).toHaveLength(1);
  });

  it('includes active and exited records when the exited filter is enabled', () => {
    render(
      <MemoryRouter>
        <StaffListPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Include exited' }));

    expect(mocks.useStaffInfinite).toHaveBeenLastCalledWith({
      search: '',
      department: null,
      active: null,
    });
  });

  it('updates the split-view preview when filtering hides the selected staff member', async () => {
    const staff: StaffListItem[] = [
      {
        id: 'class-teacher',
        employee_number: null,
        full_name: 'Test Class Teacher',
        position: 'Teacher',
        department: 'Teaching',
        employment_type: 'permanent',
        date_hired: '2026-12-01',
        date_exited: null,
        is_active: true,
        phone: null,
        email: null,
        profile_id: null,
        active_role_count: 1,
      },
      {
        id: 'rachael',
        employee_number: null,
        full_name: 'TEST Rachael Teacher',
        position: 'Teacher',
        department: 'Teaching',
        employment_type: 'contract',
        date_hired: '2026-12-04',
        date_exited: null,
        is_active: true,
        phone: null,
        email: null,
        profile_id: null,
        active_role_count: 1,
      },
    ];

    mocks.useMediaQuery.mockReturnValue(true);
    mocks.useStaffInfinite.mockImplementation(({ search }: { search: string }) => {
      const items = staff.filter((item) =>
        item.full_name.toLowerCase().includes(search.toLowerCase()),
      );
      return {
        data: { pages: [{ items, total: items.length }] },
        isLoading: false,
        isError: false,
        hasNextPage: false,
        refetch: mocks.refetch,
        fetchNextPage: vi.fn(),
      };
    });

    render(
      <MemoryRouter>
        <StaffListPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('staff-preview')).toHaveTextContent('class-teacher');
    });

    fireEvent.change(screen.getByRole('textbox', { name: /Search name/ }), {
      target: { value: 'Rachael' },
    });

    await waitFor(() => {
      expect(screen.getByTestId('staff-preview')).toHaveTextContent('rachael');
    });
  });
});
