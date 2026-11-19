import { Link } from 'react-router-dom';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { CommandPalette, IconButton, Tooltip, TooltipProvider } from '@/foundation/design';
import { NotificationBell } from '@/foundation/notifications';
import { SessionChip } from '@/foundation/session/SessionChip';
import { SyncPill } from '@/foundation/sync';
import { useBreadcrumbs } from '@/foundation/routing/useBreadcrumbs';
import { OfflinePill } from './OfflinePill';

export function TopBar() {
  const crumbs = useBreadcrumbs();

  return (
    <TooltipProvider>
      <header className="h-14 border-b border-line bg-paper-raised flex items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-4 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <svg width={28} height={28} viewBox="0 0 48 48" className="text-petrol" aria-hidden>
              <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
              <text x="24" y="30" textAnchor="middle" fontFamily="Fraunces Variable, Georgia, serif" fontSize="16" fill="currentColor">SS</text>
            </svg>
            <span className="font-display text-h4 text-ink hidden sm:inline">Springs Connect</span>
          </Link>
          {crumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-caption text-ink-muted truncate">
              {crumbs.map((c, i) => (
                <span key={`${c.label}-${i}`} className="flex items-center gap-1.5">
                  {c.to ? (
                    <Link to={c.to} className="hover:text-ink transition-colors duration-fast">
                      {c.label}
                    </Link>
                  ) : (
                    <span className="text-ink">{c.label}</span>
                  )}
                  {i < crumbs.length - 1 && <span className="text-ink-faint">/</span>}
                </span>
              ))}
            </nav>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Tooltip content="Search (⌘K)">
            <IconButton
              aria-label="Open command palette"
              size="sm"
              onClick={() =>
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
              }
            >
              <MagnifyingGlass size={16} weight="bold" />
            </IconButton>
          </Tooltip>
          <NotificationBell />
          <SyncPill />
          <OfflinePill />
          <SessionChip />
        </div>
      </header>
      <CommandPalette />
    </TooltipProvider>
  );
}