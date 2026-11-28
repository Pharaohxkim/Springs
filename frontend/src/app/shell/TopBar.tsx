import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import {
  Breadcrumbs,
  CommandPalette,
  IconButton,
  Tooltip,
  TooltipProvider,
} from '@/foundation/design';
import { NotificationBell } from '@/foundation/notifications';
import { SessionChip } from '@/foundation/session/SessionChip';
import { SyncPill } from '@/foundation/sync';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { matchBreadcrumbRoute, useBreadcrumbs } from '@/foundation/routing/useBreadcrumbs';
import { OfflinePill } from './OfflinePill';

const studentBreadcrumbRoutes = new Set([
  '/people/students/:id',
  '/people/students/:id/edit',
  '/people/students/:id/id-card',
]);
const guardianBreadcrumbRoutes = new Set(['/people/guardians/:id', '/people/guardians/:id/edit']);
const noopUnsubscribe = () => undefined;

function useCachedRecord(queryKey: QueryKey | null): unknown {
  const queryClient = useQueryClient();
  const queryHash = useMemo(() => (queryKey ? hashKey(queryKey) : null), [queryKey]);
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!queryHash) return noopUnsubscribe;
      return queryClient.getQueryCache().subscribe((event) => {
        if (event.query.queryHash === queryHash) onStoreChange();
      });
    },
    [queryClient, queryHash],
  );
  const getSnapshot = useCallback(
    () => (queryKey ? queryClient.getQueryData(queryKey) : undefined),
    [queryClient, queryKey],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function getStringValue(record: unknown, key: string): string | undefined {
  if (typeof record !== 'object' || record === null || !(key in record)) return undefined;
  const value = (record as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

export function TopBar() {
  const { pathname } = useLocation();
  const matchedRoute = matchBreadcrumbRoute(pathname);
  const routePath = matchedRoute?.route.path;
  const recordId = matchedRoute?.params.id;
  const { allowed: canReadStudents } = useCan('people.student.read');
  const { allowed: canReadGuardians } = useCan('people.guardian.read');
  const { allowed: canReadUsers } = useCan('identity.user.read');
  const studentQueryKey = useMemo(
    () =>
      canReadStudents && routePath && studentBreadcrumbRoutes.has(routePath) && recordId
        ? ['people', 'student', recordId]
        : null,
    [canReadStudents, recordId, routePath],
  );
  const guardianQueryKey = useMemo(
    () =>
      canReadGuardians && routePath && guardianBreadcrumbRoutes.has(routePath) && recordId
        ? ['people', 'guardian', recordId]
        : null,
    [canReadGuardians, recordId, routePath],
  );
  const userQueryKey = useMemo(
    () =>
      canReadUsers && routePath === '/identity/users/:id' && recordId
        ? ['identity', 'user', recordId]
        : null,
    [canReadUsers, recordId, routePath],
  );
  const studentRecord = useCachedRecord(studentQueryKey);
  const guardianRecord = useCachedRecord(guardianQueryKey);
  const userRecord = useCachedRecord(userQueryKey);
  const studentName = getStringValue(studentRecord, 'full_name');
  const guardianName = getStringValue(guardianRecord, 'full_name');
  const userName = getStringValue(userRecord, 'full_name') ?? getStringValue(userRecord, 'email');
  const currentLabel =
    routePath === '/people/students/:id' && studentName
      ? studentName
      : routePath === '/people/students/:id/edit' && studentName
        ? `Edit ${studentName}`
        : routePath === '/people/students/:id/id-card' && studentName
          ? `ID card for ${studentName}`
          : routePath === '/people/guardians/:id' && guardianName
            ? guardianName
            : routePath === '/people/guardians/:id/edit' && guardianName
              ? `Edit ${guardianName}`
              : routePath === '/identity/users/:id' && userName
                ? userName
                : undefined;
  const crumbs = useBreadcrumbs(currentLabel);

  return (
    <TooltipProvider>
      <header className="flex h-14 items-center justify-between gap-3 border-b border-line bg-paper-raised px-3 sm:px-4 lg:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3 lg:gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <svg width={28} height={28} viewBox="0 0 48 48" className="text-petrol" aria-hidden>
              <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
              <text
                x="24"
                y="30"
                textAnchor="middle"
                fontFamily="Fraunces Variable, Georgia, serif"
                fontSize="16"
                fill="currentColor"
              >
                SS
              </text>
            </svg>
            <span className="hidden font-display text-h4 text-ink lg:inline">Springs Connect</span>
          </Link>
          {crumbs.length > 0 && (
            <Breadcrumbs
              items={crumbs}
              className="hidden max-w-[min(30vw,20rem)] flex-1 text-caption md:block"
            />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Tooltip content="Search (⌘K)">
            <IconButton
              aria-label="Open command palette"
              size="sm"
              onClick={() =>
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
              }
            >
              <MagnifyingGlassIcon size={16} weight="bold" />
            </IconButton>
          </Tooltip>
          <NotificationBell />
          <span className="hidden md:inline-flex">
            <SyncPill />
          </span>
          <OfflinePill />
          <SessionChip />
        </div>
      </header>
      <CommandPalette />
    </TooltipProvider>
  );
}
