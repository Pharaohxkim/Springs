import { NavLink } from 'react-router-dom';
import { getVisibleRoutes } from '@/foundation/routing/routes';
import { useCan } from '@/foundation/permissions/useMyPermissions';

export function NavRail() {
  const visible = getVisibleRoutes().filter((r) => r.nav === 'side');

  return (
    <nav className="hidden lg:flex flex-col w-56 border-r border-line bg-paper-sunk min-h-0">
      <div className="py-3">
        {visible.map((route) => (
          <NavRailItem key={route.path} path={route.path} label={route.label} permission={route.permission} />
        ))}
      </div>
    </nav>
  );
}

function NavRailItem({
  path,
  label,
  permission,
}: {
  path: string;
  label: string;
  permission: import('@/foundation/permissions/catalog').Permission | null;
}) {
  const { allowed } = useCan(permission ?? 'identity.user.read');
  if (permission !== null && !allowed) return null;

  return (
    <NavLink
      to={path}
      end={path === '/'}
      className={({ isActive }) =>
        [
          'block px-6 py-2.5 text-small border-l-[3px] transition-colors duration-fast',
          isActive
            ? 'border-brass text-ink bg-paper-raised'
            : 'border-transparent text-ink-muted hover:text-ink hover:bg-paper-raised',
        ].join(' ')
      }
    >
      {label}
    </NavLink>
  );
}