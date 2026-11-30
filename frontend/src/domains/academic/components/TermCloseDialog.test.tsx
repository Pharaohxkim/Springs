import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TermCloseDialog } from './TermCloseDialog';

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock('../hooks', () => ({
  useTermReadiness: () => ({
    data: undefined,
    error: new Error('Readiness service unavailable'),
    isLoading: false,
    refetch: mocks.refetch,
  }),
  useCloseTerm: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
  }),
}));

vi.mock('./Dialog', () => ({
  Dialog: ({
    open,
    title,
    children,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ) : null,
}));

describe('TermCloseDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('explains readiness errors, offers retry, and prevents closing until checks load', async () => {
    const user = userEvent.setup();
    render(
      <TermCloseDialog
        open
        onClose={vi.fn()}
        termId="term-1"
        termName="First Term"
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not check close readiness: Readiness service unavailable',
    );
    expect(screen.getByRole('button', { name: 'Close term' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});
