import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMyDevices } from './useMyDevices';
import { useMySessions } from './useMySessions';

const { eqMock, fromMock, getSessionMock, orderMock, selectMock } = vi.hoisted(() => ({
  eqMock: vi.fn(),
  fromMock: vi.fn(),
  getSessionMock: vi.fn(),
  orderMock: vi.fn(),
  selectMock: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: getSessionMock },
    from: fromMock,
  },
}));

describe('current user session queries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const query = { eq: eqMock, order: orderMock, select: selectMock };
    fromMock.mockReturnValue(query);
    selectMock.mockReturnValue(query);
    eqMock.mockReturnValue(query);
    orderMock.mockResolvedValue({ data: [], error: null });
    getSessionMock.mockResolvedValue({
      data: { session: { user: { id: 'user-1' } } },
      error: null,
    });
  });

  it.each([
    ['devices', useMyDevices, 'user_devices'],
    ['sessions', useMySessions, 'user_sessions'],
  ] as const)('scopes %s to the authenticated user', async (_name, hook, table) => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result, unmount } = renderHook(() => hook(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(fromMock).toHaveBeenCalledWith(table);
    expect(eqMock).toHaveBeenCalledWith('user_id', 'user-1');

    unmount();
    queryClient.clear();
  });
});
