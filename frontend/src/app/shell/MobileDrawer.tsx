import { NavLink } from 'react-router-dom';
import { Sheet } from '@/foundation/design/overlays/Sheet';
import { getNavigationGroups, type RouteMeta } from '@/foundation/routing/routes';
import { useCan } from '@/foundation/permissions/useMyPermissions';

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileDrawer({ open, onOpenChange }: MobileDrawerProps) {
  const groups = getNavigationGroups();

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="More navigation" side="right">
      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <section key={group.label}>
            <h2 className="px-3 mb-1 text-micro font-medium uppercase tracking-[0.08em] text-ink-faint">
              {group.label}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.routes.map((route) => (
                <MobileDrawerItem key={route.path} route={route} onOpenChange={onOpenChange} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  );
}

function MobileDrawerItem({
  route,
  onOpenChange,
}: {
  route: RouteMeta;
  onOpenChange: (open: boolean) => void;
}) {
  const { allowed } = useCan(route.permission ?? 'identity.user.read');
  if (route.permission !== null && !allowed) return null;

  return (
    <li>
      <NavLink
        to={route.path}
        onClick={() => onOpenChange(false)}
        className={({ isActive }) =>
          `flex min-h-11 items-center px-3 py-2.5 rounded-md text-small transition-colors duration-fast ${
            isActive ? 'bg-paper-sunk text-ink font-medium' : 'text-ink-muted hover:text-ink hover:bg-paper-sunk'
          }`
        }
      >
        {route.label}
      </NavLink>
    </li>
  );
}