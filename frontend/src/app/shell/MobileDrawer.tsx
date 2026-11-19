import { NavLink } from 'react-router-dom';
import { Sheet } from '@/foundation/design/overlays/Sheet';
import { getVisibleRoutes } from '@/foundation/routing/routes';
import { useCan } from '@/foundation/permissions/useMyPermissions';

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileDrawer({ open, onOpenChange }: MobileDrawerProps) {
  const routes = getVisibleRoutes().filter((r) => r.nav === 'side');

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Menu" side="right">
      <ul className="flex flex-col gap-0.5">
        {routes.map((r) => {
          const { allowed } = useCan(r.permission ?? 'identity.user.read');
          if (r.permission !== null && !allowed) return null;
          return (
            <li key={r.path}>
              <NavLink
                to={r.path}
                onClick={() => onOpenChange(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-md text-small transition-colors duration-fast ${
                    isActive ? 'bg-paper-sunk text-ink font-medium' : 'text-ink-muted hover:text-ink hover:bg-paper-sunk'
                  }`
                }
              >
                {r.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}