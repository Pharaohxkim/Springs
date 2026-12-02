import { Suspense, useEffect, useMemo } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useBoot } from '@/foundation/boot';
import { BootSplash } from '@/foundation/boot';
import { LockScreen } from '@/foundation/auth';
import { getVisibleRoutes } from '@/foundation/routing/routes';
import { RouteGuard } from '@/foundation/routing/RouteGuard';
import { RouteBoundary } from '@/foundation/observability';
import { setCurrentUser } from '@/foundation/observability';
import { usePageViewTracking } from '@/foundation/analytics';
import { useWebVitals } from '@/foundation/observability/useWebVitals';
import LoginPage from '@/pages/LoginPage';
import PermissionDeniedPage from '@/pages/PermissionDeniedPage';
import NotFoundPage from '@/pages/NotFoundPage';
import PrintRoute from '@/foundation/documents/PrintRoute';
import { AppShell } from './shell/AppShell';

export function App() {
  const { state } = useBoot();

  useEffect(() => {
    if (state.kind === 'home' || state.kind === 'locked') {
      setCurrentUser(state.session.userId);
    } else {
      setCurrentUser(null);
    }
  }, [state]);

  usePageViewTracking();
  useWebVitals();

  if (state.kind === 'splash') return <BootSplash />;

  if (state.kind === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper px-6">
        <div className="text-center max-w-sm">
          <h1 className="font-display text-h2">Cannot start</h1>
          <p className="text-small text-ink-muted mt-2">{state.message}</p>
          <button
            type="button"
            onClick={() => {
              window.location.reload();
            }}
            className="mt-6 text-small text-brass hover:text-brass-hover"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  if (state.kind === 'login') return <LoginPage />;

  return (
    <>
      <SignedInShell />
      {state.kind === 'locked' && <LockScreen />}
    </>
  );
}

function SignedInShell() {
  const visibleRoutes = useMemo(() => getVisibleRoutes(), []);
  const routeElements = useMemo(
    () =>
      visibleRoutes.map((route) => {
        const Component = route.component;
        return (
          <Route
            key={route.path}
            path={route.path}
            element={
              <RouteGuard
                permission={route.permission}
                {...(route.permissionsAnyOf ? { permissionsAnyOf: route.permissionsAnyOf } : {})}
                {...(route.scope ? { scope: route.scope } : {})}
              >
                <RouteBoundary route={route.path}>
                  <Suspense
                    fallback={<div className="p-6 text-small text-ink-muted">Loading…</div>}
                  >
                    <Component />
                  </Suspense>
                </RouteBoundary>
              </RouteGuard>
            }
          />
        );
      }),
    [visibleRoutes],
  );

  return (
    <Routes>
      <Route
        path="/print/document"
        element={
          <RouteBoundary route="/print/document">
            <Suspense fallback={null}>
              <PrintRoute />
            </Suspense>
          </RouteBoundary>
        }
      />
      <Route element={<AppShell />}>
        {routeElements}
        <Route path="/403" element={<PermissionDeniedPage />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
