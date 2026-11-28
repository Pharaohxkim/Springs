import { useLocation, matchPath } from 'react-router-dom';
import { useMemo } from 'react';
import { ROUTES, type RouteMeta } from './routes';

export interface Crumb {
  label: string;
  to?: string;
}

export interface BreadcrumbRouteMatch {
  route: RouteMeta;
  params: Record<string, string>;
}

export function matchBreadcrumbRoute(pathname: string): BreadcrumbRouteMatch | null {
  for (const route of ROUTES) {
    if (route.path === pathname) return { route, params: {} };

    const match = matchPath(route.path, pathname);
    if (!match) continue;

    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(match.params)) {
      if (value !== undefined) params[key] = value;
    }
    return { route, params };
  }
  return null;
}

/**
 * Walks the route table from the current path back to root via `parentPath`.
 * Returns breadcrumb items in root-to-leaf order. Root (path '/') is included
 * as "Home" unless the current route *is* root.
 *
 * Dynamic routes use `resolveCrumb(params)` if provided; otherwise `label`.
 */
export function useBreadcrumbs(currentLabel?: string): Crumb[] {
  const location = useLocation();

  return useMemo(() => {
    const leaf = matchBreadcrumbRoute(location.pathname);
    if (!leaf) return [];
    if (leaf.route.path === '/') return [];

    const chain: BreadcrumbRouteMatch[] = [leaf];
    let current = leaf.route;
    while (current.parentPath) {
      const parent = ROUTES.find((r) => r.path === current.parentPath);
      if (!parent) break;
      chain.unshift({ route: parent, params: leaf.params });
      current = parent;
    }

    const crumbs: Crumb[] = [{ label: 'Home', to: '/' }];
    for (const { route, params } of chain) {
      const label =
        route.path === leaf.route.path && currentLabel
          ? currentLabel
          : route.resolveCrumb
            ? route.resolveCrumb(params)
            : route.label;
      crumbs.push(route.path === leaf.route.path ? { label } : { label, to: route.path });
    }

    return crumbs;
  }, [currentLabel, location.pathname]);
}
