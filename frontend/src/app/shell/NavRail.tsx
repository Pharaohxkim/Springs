import { NavLink } from 'react-router-dom';
import { getNavigationGroups } from '@/foundation/routing/routes';
import { useCan } from '@/foundation/permissions/useMyPermissions';

export function NavRail() {
  const groups = getNavigationGroups();

  return (
    <nav aria-label="Primary navigation" className="hidden lg:flex flex-col w-56 border-r border-line bg-paper-sunk min-h-0 overflow-y-auto">
      <div className="py-4">
        {groups.map((group) => (
          <section key={group.label} className="mb-4 last:mb-0">
            <h2 className="px-6 pb-1 text-micro font-medium uppercase tracking-[0.08em] text-ink-faint">
              {group.label}
            </h2>
            {group.routes.map((route) => (
              <NavRailItem key={route.path} path={route.path} label={route.label} permission={route.permission} />
            ))}
          </section>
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