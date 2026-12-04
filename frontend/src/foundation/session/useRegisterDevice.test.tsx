import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRegisterDevice } from './useRegisterDevice';

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: rpcMock },
}));

vi.mock('./device', () => ({
  getOrCreateDeviceId: () => 'device-1',
  detectDeviceKind: () => 'desktop',
}));

describe('useRegisterDevice', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('invalidates cached device and session lists after registration', async () => {
    rpcMock.mockResolvedValue({
      data: 'device-row-1',
      error: null,
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result, unmount } = renderHook(() => useRegisterDevice(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ label: 'desktop · device' });
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['foundation', 'my-devices'],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['foundation', 'my-sessions'],
    });

    unmount();
    queryClient.clear();
  });
});
