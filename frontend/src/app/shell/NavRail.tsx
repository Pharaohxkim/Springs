import { NavLink } from 'react-router-dom';
import {
  ClipboardTextIcon,
  FileTextIcon,
  FlaskIcon,
  GraduationCapIcon,
  HeartbeatIcon,
  KeyIcon,
  ListBulletsIcon,
  NotePencilIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react';
import { useVisibleNavigation } from './useVisibleNavigation';

const NAV_ICONS = {
  '/admin/health': HeartbeatIcon,
  '/identity/users': UsersThreeIcon,
  '/identity/roles': ShieldCheckIcon,
  '/identity/permissions': KeyIcon,
  '/identity/audit': ClipboardTextIcon,
  '/academic': GraduationCapIcon,
  '/people': UsersIcon,
  '/_smoke': FlaskIcon,
  '/reference/list': ListBulletsIcon,
  '/reference/detail': FileTextIcon,
  '/reference/form': NotePencilIcon,
  '/reference/settings': SlidersHorizontalIcon,
} as const;

export function NavRail() {
  const { groups } = useVisibleNavigation();

  return (
    <nav
      aria-label="Primary navigation"
      className="hidden min-h-0 w-56 shrink-0 flex-col overflow-y-auto overscroll-y-contain border-r border-line bg-paper-sunk lg:flex"
    >
      <div className="flex-1 py-5">
        {groups.map((group) => (
          <section
            key={group.label}
            className="mt-4 border-t border-line px-3 pt-4 first:mt-0 first:border-t-0 first:pt-0"
          >
            <h2 className="mb-2 px-2 text-micro font-semibold uppercase tracking-[0.1em] text-ink-faint">
              {group.label}
            </h2>
            {group.routes.map((route) => (
              <NavRailItem key={route.path} path={route.path} label={route.label} />
            ))}
          </section>
        ))}
      </div>
    </nav>
  );
}

function NavRailItem({ path, label }: { path: string; label: string }) {
  const Icon = path in NAV_ICONS ? NAV_ICONS[path as keyof typeof NAV_ICONS] : ListBulletsIcon;

  return (
    <NavLink
      to={path}
      end={path === '/'}
      aria-label={label}
      className={({ isActive }) =>
        [
          'group flex min-h-11 items-center gap-3 rounded-md border-l-[3px] px-3 py-2 text-small font-medium',
          'transition-[background-color,color,border-color,box-shadow] duration-fast ease-standard',
          'motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
          isActive
            ? 'border-brass bg-paper-raised text-petrol shadow-elev1'
            : 'border-transparent text-ink-muted hover:border-line-strong hover:bg-paper-raised hover:text-ink',
        ].join(' ')
      }
    >
      <Icon
        size={18}
        weight="regular"
        aria-hidden
        className="shrink-0 text-ink-faint transition-colors duration-fast group-hover:text-petrol group-aria-[current=page]:text-petrol motion-reduce:transition-none"
      />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}
