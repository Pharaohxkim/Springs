import { Link, Navigate, useParams } from 'react-router-dom';
import {
  BellIcon,
  DevicesIcon,
  InfoIcon,
  ShieldCheckIcon,
  UserCircleIcon,
} from '@phosphor-icons/react';
import { ErrorState, PageHeader, Skeleton } from '@/foundation/design';
import { permissionIsGranted, useMyPermissions } from '@/foundation/permissions/useMyPermissions';
import { getSettingsSections } from '@/foundation/settings';

const SECTION_ICONS: Partial<Record<string, typeof UserCircleIcon>> = {
  profile: UserCircleIcon,
  security: ShieldCheckIcon,
  notifications: BellIcon,
  devices: DevicesIcon,
  about: InfoIcon,
} as const;

export default function SettingsLayout() {
  const { section } = useParams<{ section: string }>();
  const allSections = getSettingsSections();
  const { data: permissions, isLoading, error, refetch } = useMyPermissions();

  const visible = allSections.filter(
    (item) => item.permission === null || permissionIsGranted(permissions, item.permission),
  );
  const current = section ? visible.find((item) => item.id === section) : undefined;

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-10">
        <PageHeader
          title="Settings"
          subtitle="Manage your account and preferences."
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Settings' }]}
          compactOnMobile
        />
        <Skeleton className="h-14 w-full max-w-2xl rounded-pill" />
        <Skeleton className="mt-6 h-80 w-full rounded-md" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-10">
        <PageHeader
          title="Settings"
          subtitle="Manage your account and preferences."
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Settings' }]}
          compactOnMobile
        />
        <ErrorState
          title="Settings could not be loaded"
          message={error.message || 'Check your connection and try again.'}
          onRetry={() => {
            void refetch();
          }}
        />
      </div>
    );
  }

  if (!current) {
    const firstVisible = visible[0];
    return <Navigate to={firstVisible ? `/settings/${firstVisible.id}` : '/'} replace />;
  }

  const CurrentComponent = current.component;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-10">
      <PageHeader
        title="Settings"
        subtitle="Manage your account and preferences."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Settings' }, { label: current.label }]}
        compactOnMobile
      />

      <nav aria-label="Settings sections" className="mb-6">
        <div className="inline-flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-pill border border-line bg-paper-sunk p-1.5 sm:w-auto">
          {visible.map((item) => {
            const Icon = SECTION_ICONS[item.id];
            const isCurrent = current.id === item.id;

            return (
              <Link
                key={item.id}
                to={`/settings/${item.id}`}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-pill px-3 text-small font-medium transition-colors duration-fast press focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)] sm:px-4 ${
                  isCurrent
                    ? 'bg-petrol text-ink-inverse shadow-elev1'
                    : 'text-ink-muted hover:bg-paper-raised hover:text-ink'
                }`}
              >
                {Icon ? <Icon size={16} weight={isCurrent ? 'fill' : 'regular'} /> : null}
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main className="rounded-md border border-line bg-paper-raised p-4 shadow-elev1 sm:p-6 lg:p-8">
        <CurrentComponent />
      </main>
    </div>
  );
}
