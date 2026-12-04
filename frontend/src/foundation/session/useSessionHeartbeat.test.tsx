import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionHeartbeat } from './useSessionHeartbeat';

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: rpcMock },
}));

vi.mock('./device', () => ({
  getOrCreateDeviceId: () => 'device-1',
}));

describe('useSessionHeartbeat', () => {
  beforeEach(() => {
    rpcMock.mockResolvedValue({
      data: false,
      error: null,
    });
    vi.stubGlobal('navigator', { onLine: true });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does not heartbeat until device registration enables it', async () => {
    const onRevoked = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ enabled }) => useSessionHeartbeat(onRevoked, enabled),
      { initialProps: { enabled: false } },
    );

    expect(rpcMock).not.toHaveBeenCalled();
    expect(onRevoked).not.toHaveBeenCalled();

    rerender({ enabled: true });
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledOnce();
    });
    expect(onRevoked).toHaveBeenCalledOnce();

    unmount();
  });
});
