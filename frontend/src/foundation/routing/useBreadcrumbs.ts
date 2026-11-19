import { useLocation, matchPath } from 'react-router-dom';
import { useMemo } from 'react';
import { ROUTES, type RouteMeta } from './routes';

export interface Crumb {
  label: string;
  to?: string;
}

/**
 * Walks the route table from the current path back to root via `parentPath`.
 * Returns breadcrumb items in root-to-leaf order. Root (path '/') is included
 * as "Home" unless the current route *is* root.
 *
 * Dynamic routes use `resolveCrumb(params)` if provided; otherwise `label`.
 */
export function useBreadcrumbs(): Crumb[] {
  const location = useLocation();

  return useMemo(() => {
    const matched: { route: RouteMeta; params: Record<string, string> }[] = [];
    for (const route of ROUTES) {
      if (route.path === location.pathname) {
        matched.push({ route, params: {} });
        break;
      }
      const m = matchPath(route.path, location.pathname);
      if (m) {
        const params: Record<string, string> = {};
        for (const [k, v] of Object.entries(m.params)) {
          if (v !== undefined) params[k] = v;
        }
        matched.push({ route, params });
        break;
      }
    }

    if (matched.length === 0) return [];

    const leaf = matched[0];
    if (leaf.route.path === '/') return [];

    const chain: { route: RouteMeta; params: Record<string, string> }[] = [leaf];
    let current = leaf.route;
    while (current.parentPath) {
      const parent = ROUTES.find((r) => r.path === current.parentPath);
      if (!parent) break;
      chain.unshift({ route: parent, params: leaf.params });
      current = parent;
    }

    const crumbs: Crumb[] = [{ label: 'Home', to: '/' }];
    for (const { route, params } of chain) {
      const label = route.resolveCrumb ? route.resolveCrumb(params) : route.label;
      crumbs.push({
        label,
        to: route.path === leaf.route.path ? undefined : route.path,
      });
    }

    return crumbs;
  }, [location.pathname]);
}