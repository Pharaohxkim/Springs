import { useMemo } from 'react';
import { getHomeWidgets } from '@/foundation/home';
import { permissionIsGranted, useMyPermissions } from '@/foundation/permissions/useMyPermissions';

import { Link } from 'react-router-dom';
import { getHomePrimarySections, type HomePrimaryScope } from '@/foundation/home';
import { useMyScope, type MyScope } from '@/foundation/session/useMyScope';
import { ErrorState, Skeleton } from '@/foundation/design';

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
  if (scope.subject_ids.length > 0) return 'subject_teacher';
  if (scope.stream_ids.length > 0) return 'class_teacher';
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
      <div className="px-4 sm:px-6 lg:px-10 py-6 sm:py-10 max-w-6xl">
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
      <div className="px-4 sm:px-6 lg:px-10 py-6 sm:py-10 max-w-6xl">
        <Skeleton className="h-8 w-64 mb-3" />
        <Skeleton className="h-4 w-96 mb-8" />
        <Skeleton className="h-48 w-full mb-6 rounded-md" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-32 w-full rounded-md" />
          <Skeleton className="h-32 w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (!scope) {
    return (
      <div className="px-4 sm:px-6 lg:px-10 py-6 sm:py-10 max-w-6xl">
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
    <div className="px-4 sm:px-6 lg:px-10 py-6 sm:py-10 max-w-6xl">
      <header className="mb-8">
        <h1 className="text-h1 font-display text-ink">
          {greeting()}
          {firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="mt-1 text-small text-ink-muted">{roleLabel(scope) ?? 'Welcome'}</p>
      </header>

      {primarySections.length > 0 ? (
        <section className="flex flex-col gap-6 mb-10">
          {primarySections.map((s) => {
            const Component = s.component;
            return <Component key={s.id} />;
          })}
        </section>
      ) : null}

      {widgets.length > 0 ? (
        <section>
          <h2 className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
            Quick links
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
