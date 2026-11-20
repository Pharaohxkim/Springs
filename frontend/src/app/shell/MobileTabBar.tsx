import { NavLink } from 'react-router-dom';
import { House, Gear } from '@phosphor-icons/react';
import { useMemo, useState, type ReactElement } from 'react';
import { getVisibleRoutes } from '@/foundation/routing/routes';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { MobileDrawer } from './MobileDrawer';

const ICONS: Record<string, ReactElement> = {
  '/': <House size={20} weight="regular" />,
  '/settings/:section': <Gear size={20} weight="regular" />,
};

export function MobileTabBar() {
  const routes = useMemo(() => getVisibleRoutes(), []);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const tabs = routes.filter((r) => r.nav === 'tab');
  const more = routes.filter((r) => r.nav === 'side');

  return (
    <>
      <nav
        aria-label="Primary"
        className="lg:hidden fixed bottom-0 inset-x-0 border-t border-line bg-paper-raised z-30"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="flex">
          {tabs.map((r) => {
            const { allowed } = useCan(r.permission ?? 'identity.user.read');
            if (r.permission !== null && !allowed) return null;
            return (
              <li key={r.path} className="flex-1">
                <NavLink
                  to={r.path.replace('/:section', '/profile')}
                  className={({ isActive }) =>
                    `flex min-h-11 flex-col items-center justify-center gap-0.5 py-2 text-micro uppercase tracking-[0.06em] ${
                      isActive ? 'text-petrol' : 'text-ink-muted'
                    }`
                  }
                >
                  {ICONS[r.path] ?? null}
                  {r.label}
                </NavLink>
              </li>
            );
          })}
          {more.length > 0 && (
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="w-full min-h-11 flex flex-col items-center justify-center gap-0.5 py-2 text-micro uppercase tracking-[0.06em] text-ink-muted"
              >
                More
              </button>
            </li>
          )}
        </ul>
      </nav>
      <MobileDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </>
  );
}