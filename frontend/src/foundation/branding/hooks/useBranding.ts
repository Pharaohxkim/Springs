import { useQuery } from '@tanstack/react-query';
import { fetchBranding, FALLBACK_BRANDING } from '../data/branding.data';
import type { Branding } from '../types';

/**
 * Returns the school branding. Cached for 1 hour (signed URLs need refreshing).
 * On fetch failure, returns FALLBACK_BRANDING so documents still render with
 * the school name even when the crest can't be signed.
 */
export function useBranding(): Branding {
  const { data } = useQuery({
    queryKey: ['branding'],
    queryFn: fetchBranding,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  return data ?? FALLBACK_BRANDING;
}