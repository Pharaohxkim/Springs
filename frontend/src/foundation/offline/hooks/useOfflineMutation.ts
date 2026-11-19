import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { enqueue } from '../outbox';
import { syncEngine } from '../engine';
import type { Sensitivity } from '../types';

export interface OfflineMutationOptions<TInput, TOutput> {
  domain: string;
  action: string;
  scope?: Record<string, unknown>;
  sensitivity: Sensitivity;
  mutationFn: (input: TInput) => Promise<TOutput>;
  onOptimisticUpdate?: (input: TInput) => void;
  invalidateKeys?: QueryKey[];
}

function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const m = err.message.toLowerCase();
    return m.includes('failed to fetch') || m.includes('networkerror') || m.includes('network error');
  }
  return false;
}

export function useOfflineMutation<TInput, TOutput>(options: OfflineMutationOptions<TInput, TOutput>) {
  const queryClient = useQueryClient();

  return useMutation<TOutput | undefined, Error, TInput>({
    mutationFn: async (input: TInput) => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        try {
          const result = await options.mutationFn(input);
          if (options.invalidateKeys) {
            for (const key of options.invalidateKeys) {
              void queryClient.invalidateQueries({ queryKey: key });
            }
          }
          return result;
        } catch (err) {
          if (!isNetworkError(err)) throw err;
          // Network failure while online — fall through to enqueue
        }
      }

      await enqueue({
        domain: options.domain,
        action: options.action,
        scope: options.scope,
        payload: input,
        sensitivity: options.sensitivity,
      });

      options.onOptimisticUpdate?.(input);
      void syncEngine.drainDomain(options.domain);

      return undefined;
    },
  });
}