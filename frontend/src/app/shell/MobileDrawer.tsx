import { NavLink } from 'react-router-dom';
import { Sheet } from '@/foundation/design/overlays/Sheet';
import type { RouteMeta } from '@/foundation/routing/routes';
import { useVisibleNavigation } from './useVisibleNavigation';

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileDrawer({ open, onOpenChange }: MobileDrawerProps) {
  const { groups } = useVisibleNavigation();

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="More navigation" side="right">
      <nav aria-label="More navigation" className="flex flex-col gap-5">
        {groups.map((group) => (
          <section
            key={group.label}
            className="border-t border-line pt-4 first:border-t-0 first:pt-0"
          >
            <h2 className="mb-2 px-3 text-micro font-semibold uppercase tracking-[0.1em] text-ink-faint">
              {group.label}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.routes.map((route) => (
                <MobileDrawerItem key={route.path} route={route} onOpenChange={onOpenChange} />
              ))}
            </ul>
          </section>
        ))}
      </nav>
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
  return (
    <li>
      <NavLink
        to={route.path}
        onClick={() => {
          onOpenChange(false);
        }}
        className={({ isActive }) =>
          `flex min-h-11 items-center rounded-md border-l-[3px] px-3 py-2.5 text-small transition-[background-color,color,border-color] duration-fast motion-reduce:transition-none ${
            isActive
              ? 'border-brass bg-petrol/10 font-semibold text-petrol'
              : 'border-transparent text-ink-muted hover:bg-paper-sunk hover:text-ink'
          }`
        }
      >
        {route.label}
      </NavLink>
    </li>
  );
}
