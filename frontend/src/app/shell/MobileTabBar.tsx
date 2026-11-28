import { NavLink, matchPath, useLocation } from 'react-router-dom';
import { GearIcon, HouseIcon } from '@phosphor-icons/react';
import { useState, type ReactElement } from 'react';
import { useVisibleNavigation } from './useVisibleNavigation';
import { MobileDrawer } from './MobileDrawer';

const ICONS: Record<string, ReactElement> = {
  '/': <HouseIcon size={20} weight="regular" />,
  '/settings/:section': <GearIcon size={20} weight="regular" />,
};

export function MobileTabBar() {
  const { pathname } = useLocation();
  const { tabs, groups } = useVisibleNavigation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const more = groups.flatMap((group) => group.routes);
  const moreIsActive = more.some((route) =>
    Boolean(matchPath({ path: route.path, end: route.path === '/' }, pathname)),
  );

  return (
    <>
      <nav
        aria-label="Primary"
        className="lg:hidden fixed bottom-0 inset-x-0 border-t border-line bg-paper-raised z-30"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="flex">
          {tabs.map((r) => {
            const tabTo =
              r.path === '/settings/:section' && pathname.startsWith('/settings/')
                ? pathname
                : r.path.replace('/:section', '/profile');
            return (
              <li key={r.path} className="flex-1">
                <NavLink
                  to={tabTo}
                  end={r.path === '/'}
                  className={({ isActive }) => {
                    return `touch-target relative flex h-14 flex-col items-center justify-center gap-0.5 py-2 text-micro uppercase tracking-[0.06em] transition-colors duration-fast motion-reduce:transition-none ${
                      isActive ? 'font-semibold text-petrol' : 'text-ink-muted hover:text-ink'
                    }`;
                  }}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span aria-hidden className="absolute top-0 h-1 w-6 rounded-b bg-brass" />
                      )}
                      {ICONS[r.path] ?? null}
                      {r.label}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
          {more.length > 0 && (
            <li className="flex-1">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(true);
                }}
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                aria-current={moreIsActive ? 'page' : undefined}
                className={`touch-target relative flex h-14 w-full flex-col items-center justify-center gap-0.5 py-2 text-micro uppercase tracking-[0.06em] transition-colors duration-fast motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)] ${
                  moreIsActive ? 'font-semibold text-petrol' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {moreIsActive ? (
                  <span className="absolute top-0 h-1 w-6 rounded-b bg-brass" aria-hidden />
                ) : null}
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
