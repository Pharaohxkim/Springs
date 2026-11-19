import { useQuery } from '@tanstack/react-query';
import { fetchJob } from '../data/jobs.data';
import type { Job } from '../types';

interface UseJobOptions {
  onComplete?: (job: Job) => void;
  /** Stop polling after this many ms. Default 30s. */
  timeoutMs?: number;
}

export function useJob(jobId: string | null, options: UseJobOptions = {}) {
  const { timeoutMs = 30_000 } = options;

  return useQuery({
    queryKey: ['foundation', 'job', jobId],
    queryFn: () => fetchJob(jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data as Job | undefined;
      if (!data) return 2000;
      if (data.status === 'done' || data.status === 'failed' || data.status === 'cancelled') {
        return false;
      }
      const elapsed = Date.now() - new Date(data.created_at).getTime();
      if (elapsed > timeoutMs) return false;
      return 2000;
    },
    staleTime: 0,
  });
}