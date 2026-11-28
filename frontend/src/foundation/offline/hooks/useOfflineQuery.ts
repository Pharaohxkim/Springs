import { useQuery, type QueryKey, type UseQueryResult } from '@tanstack/react-query';
import { readCache, writeCache } from '../cache';

export interface OfflineQueryOptions<T> {
  queryKey: QueryKey;
  queryFn: () => Promise<T>;
  cache: {
    domain: string;
    entity: string;
    id: string;
    ttl_s?: number;
  };
  staleTime?: number;
  enabled?: boolean;
}

function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network error') ||
      msg.includes('fetch failed')
    );
  }
  return false;
}

export function useOfflineQuery<T>(options: OfflineQueryOptions<T>): UseQueryResult<T> {
  return useQuery<T>({
    queryKey: options.queryKey,
    queryFn: async () => {
      const { domain, entity, id, ttl_s } = options.cache;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = await readCache<T>(domain, entity, id);
        if (cached !== null) return cached;
        throw new Error('Offline and no cached data available');
      }

      let data: T;
      try {
        data = await options.queryFn();
      } catch (err) {
        if (isNetworkError(err)) {
          const cached = await readCache<T>(domain, entity, id);
          if (cached !== null) return cached;
        }
        throw err;
      }

      try {
        await writeCache(domain, entity, id, data, ttl_s ?? null);
      } catch (cacheError) {
        console.warn('[offline] Cache persistence failed; returning live data.', {
          domain,
          entity,
          error: cacheError,
        });
      }

      return data;
    },
    staleTime: options.staleTime ?? 30_000,
    enabled: options.enabled ?? true,
  });
}
