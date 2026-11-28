import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readCache, writeCache } from '../cache';
import { useOfflineQuery } from './useOfflineQuery';

vi.mock('../cache', () => ({
  readCache: vi.fn(),
  writeCache: vi.fn(),
}));

describe('useOfflineQuery', () => {
  beforeEach(() => {
    vi.mocked(readCache).mockResolvedValue(null);
    vi.mocked(writeCache).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns live data when optional cache persistence fails', async () => {
    const data = [{ id: 'principal' }];
    const queryFn = vi.fn().mockResolvedValue(data);
    const cacheError = new Error('Missing required OPFS APIs.');
    vi.mocked(writeCache).mockRejectedValue(cacheError);
    const warn = vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
      () =>
        useOfflineQuery({
          queryKey: ['identity', 'roles'],
          queryFn,
          cache: { domain: 'identity', entity: 'roles', id: 'all' },
        }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(data);
    expect(queryFn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      '[offline] Cache persistence failed; returning live data.',
      expect.objectContaining({ domain: 'identity', entity: 'roles', error: cacheError }),
    );

    client.clear();
  });
});
