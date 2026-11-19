import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { sanitizePath } from './catalog';
import { track } from './track';

/**
 * Fires `page.view` on every route change. Mount once inside the shell,
 * inside the router. Path is sanitized so UUIDs/IDs don't leak.
 */
export function usePageViewTracking(): void {
  const location = useLocation();
  useEffect(() => {
    track('page.view', { route: sanitizePath(location.pathname) });
  }, [location.pathname]);
}