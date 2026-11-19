import { useEffect } from 'react';
import { onCLS, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';
import { track } from '@/foundation/analytics';
import { sanitizePath } from '@/foundation/analytics/catalog';

/**
 * Captures Web Vitals per route. Fires one event per metric per page load.
 * Meant to be mounted once in the app shell.
 */
export function useWebVitals(): void {
  useEffect(() => {
    const route = sanitizePath(window.location.pathname);

    const report = (metric: Metric) => {
      track('app.perf', {
        metric: metric.name,
        value: Math.round(metric.value),
        rating: metric.rating,
        route,
      });
    };

    onLCP(report);
    onINP(report);
    onCLS(report);
    onTTFB(report);
  }, []);
}