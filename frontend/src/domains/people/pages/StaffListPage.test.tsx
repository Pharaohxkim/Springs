import { render, screen } from '@testing-library/react';
import type { ReactNode, Ref } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StaffListPage from './StaffListPage';

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useStaffDepartments: () => ({ data: [], isLoading: false }),
  useStaffInfinite: () => ({
    data: undefined,
    isLoading: false,
    isError: true,
    error: new Error('Backend unavailable'),
    hasNextPage: false,
    refetch: mocks.refetch,
    fetchNextPage: vi.fn(),
  }),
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
  useMediaQuery: () => false,
  useKeyboardShortcuts: vi.fn(),
  MobileFAB: () => null,
}));

describe('StaffListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});
