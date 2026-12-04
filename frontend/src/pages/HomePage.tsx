import { useMemo } from 'react';
import { getHomeWidgets } from '@/foundation/home';
import { permissionIsGranted, useMyPermissions } from '@/foundation/permissions/useMyPermissions';

import { Link } from 'react-router-dom';
import { getHomePrimarySections, type HomePrimaryScope } from '@/foundation/home';
import { useMyScope, type MyScope } from '@/foundation/session/useMyScope';
import { ErrorState, Skeleton } from '@/foundation/design';
import { AdminSetupGuide } from '@/app/home/AdminSetupGuide';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function pickPrimaryScope(scope: MyScope): HomePrimaryScope {
  if (scope.is_admin) return 'admin';
  const roleString = scope.role_labels.join(' ').toLowerCase();
  if (scope.is_self_only) {
    if (roleString.includes('guardian')) return 'guardian';
    if (roleString.includes('student')) return 'student';
    return 'self';
  }
  if (scope.class_teacher_stream_ids.length > 0) return 'class_teacher';
  if (scope.subject_ids.length > 0) return 'subject_teacher';
  if (roleString.includes('subject teacher')) return 'subject_teacher';
  if (roleString.includes('class teacher')) return 'class_teacher';
  if (roleString.includes('guardian')) return 'guardian';
  if (roleString.includes('student')) return 'student';
  return 'self';
}

function roleLabel(scope: MyScope): string | null {
  if (scope.role_labels.length === 0) return null;
  return scope.role_labels.join(' · ');
}

export default function HomePage() {
  const { scope, isLoading: scopeLoading, error: scopeError, refetch: refetchScope } = useMyScope();
  const {
    data: permissions,
    isLoading: permissionsLoading,
    error: permissionsError,
    refetch: refetchPermissions,
  } = useMyPermissions();
  const primaryScope = useMemo(() => (scope ? pickPrimaryScope(scope) : null), [scope]);
  const allWidgets = useMemo(() => getHomeWidgets(), []);
  const widgets = useMemo(
    () =>
      allWidgets.filter(
        (widget) =>
          (!widget.scopes || (primaryScope !== null && widget.scopes.includes(primaryScope))) &&
          widget.permissions.every((permission) => permissionIsGranted(permissions, permission)),
      ),
    [allWidgets, permissions, primaryScope],
  );

  const primarySections = useMemo(
    () =>
      primaryScope
        ? getHomePrimarySections(primaryScope).filter(
            (section) =>
              (section.permissions ?? []).every((permission) =>
                permissionIsGranted(permissions, permission),
              ) &&
              (section.permissionsAnyOf === undefined ||
                section.permissionsAnyOf.some((permission) =>
                  permissionIsGranted(permissions, permission),
                )),
          )
        : [],
    [permissions, primaryScope],
  );
  const firstName = scope?.display_name?.trim().split(/\s+/)[0] ?? '';

  if (scopeError || permissionsError) {
    return (
      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10 max-w-7xl">
        <ErrorState
          title="Couldn't load your home page"
          message={(scopeError ?? permissionsError)?.message ?? 'Try again.'}
          onRetry={() => {
            void Promise.all([refetchScope(), refetchPermissions()]);
          }}
        />
      </div>
    );
  }

  if (scopeLoading || permissionsLoading) {
    return (
      <div className="max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <Skeleton className="mb-6 h-24 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-24 w-full rounded-md" />
          <Skeleton className="h-24 w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (!scope) {
    return (
      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-10 max-w-7xl">
        <ErrorState
          title="Couldn't load your role scope"
          message="The server returned no role scope for your account."
          onRetry={() => {
            void refetchScope();
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      <header className="relative mb-6 overflow-hidden rounded-lg border border-petrol bg-petrol px-5 py-6 shadow-elev1 sm:px-8 sm:py-8">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-24 h-24 w-24 rounded-full border border-petrol-hover"
        />
        <div
          aria-hidden="true"
          className="absolute -right-2 -top-14 h-16 w-16 rounded-full border border-petrol-hover"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-micro font-medium uppercase tracking-[0.12em] text-ink-inverse">
              {primaryScope === 'admin' ? 'School dashboard' : 'Your dashboard'}
            </p>
            <h1 className="mt-1 font-display text-h1 text-ink-inverse">
              {greeting()}
              {firstName ? `, ${firstName}` : ''}
            </h1>
            <p className="mt-2 max-w-xl text-small text-ink-inverse">
              {primaryScope === 'admin'
                ? 'A clear view of school setup and day-to-day operations.'
                : 'Your school workspace, shaped around your role.'}
            </p>
          </div>
          {roleLabel(scope) ? (
            <span className="rounded-pill border border-petrol-hover bg-petrol-hover px-3 py-2 text-caption font-medium text-ink-inverse">
              {roleLabel(scope)}
            </span>
          ) : null}
        </div>
      </header>

      {primaryScope === 'admin' ? <AdminSetupGuide permissions={permissions} /> : null}

      {primarySections.length > 0 ? (
        <section
          aria-label="Workspace overview"
          className={`mb-6 grid grid-cols-1 gap-4 ${
            primaryScope === 'admin' ? 'lg:grid-cols-2' : ''
          }`}
        >
          {primarySections.map((s) => {
            const Component = s.component;
            return (
              <div
                key={s.id}
                className={
                  primaryScope === 'admin' && s.id === 'teaching.admin-overview'
                    ? 'lg:col-span-2'
                    : ''
                }
              >
                <Component />
              </div>
            );
          })}
        </section>
      ) : null}

      {widgets.length > 0 ? (
        <section aria-labelledby="home-shortcuts-heading">
          <h2
            id="home-shortcuts-heading"
            className="mb-3 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
          >
            More from your workspace
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {widgets.map((w) => {
              const Component = w.component;
              return <Component key={w.id} />;
            })}
          </div>
        </section>
      ) : null}

      {primarySections.length === 0 && widgets.length === 0 ? (
        <section className="bg-paper-raised border border-line rounded-md p-8 text-center">
          <p className="text-small text-ink">Nothing on your home page yet.</p>
          <p className="text-caption text-ink-muted mt-1">
            Widgets and shortcuts appear as your domains come online.
          </p>
          <Link
            to="/settings/profile"
            className="mt-4 inline-block text-caption text-petrol hover:underline"
          >
            Open settings
          </Link>
        </section>
      ) : null}
    </div>
  );
}
