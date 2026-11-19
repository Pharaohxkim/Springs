import { useMutation } from '@tanstack/react-query';
import { submitJob } from '../data/jobs.data';
import type { JobKind } from '../types';

export function useSubmitJob() {
  return useMutation({
    mutationFn: async ({ kind, params }: { kind: JobKind; params: Record<string, unknown> }) =>
      submitJob(kind, params),
  });
}