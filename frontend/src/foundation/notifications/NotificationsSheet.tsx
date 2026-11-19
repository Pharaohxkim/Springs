import { useNavigate } from 'react-router-dom';
import {
  Info,
  CheckCircle,
  Warning,
  WarningOctagon,
  Trash,
} from '@phosphor-icons/react';
import { Sheet } from '@/foundation/design/overlays/Sheet';
import { Button } from '@/foundation/design/primitives/Button';
import { StampBadge } from '@/foundation/design/primitives/Badge';
import {
  useDeleteNotification,
  useMarkAllRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from './hooks/useNotifications';
import type { AppNotification } from './types';

interface NotificationsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const KIND_META: Record<string, { icon: React.ReactNode; tone: 'draft' | 'success' | 'warning' | 'danger' | 'info' }> = {
  info: { icon: <Info size={16} weight="regular" className="text-ink-muted" />, tone: 'info' },
  success: { icon: <CheckCircle size={16} weight="regular" className="text-state-ok" />, tone: 'success' },
  warning: { icon: <Warning size={16} weight="regular" className="text-brass" />, tone: 'warning' },
  danger: { icon: <WarningOctagon size={16} weight="regular" className="text-state-danger" />, tone: 'danger' },
};

function formatTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Africa/Nairobi', day: '2-digit', month: 'short' });
}

export function NotificationsSheet({ open, onOpenChange }: NotificationsSheetProps) {
  const { data: notifications = [], isLoading } = useNotifications();
  const { data: unread = 0 } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllRead();
  const remove = useDeleteNotification();
  const navigate = useNavigate();

  const handleClick = (notification: AppNotification) => {
    if (!notification.read_at) {
      markRead.mutate(notification.id);
    }
    if (notification.action_url) {
      onOpenChange(false);
      navigate(notification.action_url);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Notifications" side="right" width="md">
      <div className="flex items-center justify-between mb-4 -mt-2">
        <p className="text-caption text-ink-muted">
          {unread > 0 ? `${unread} unread` : 'All caught up'}
        </p>
        {unread > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => markAll.mutate()}
            loading={markAll.isPending}
          >
            Mark all read
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-small text-ink-muted py-4">Loading…</p>
      ) : notifications.length === 0 ? (
        <p className="text-small text-ink-muted py-8 text-center">No notifications yet.</p>
      ) : (
        <div className="flex flex-col">
          {notifications.map((n) => {
            const meta = KIND_META[n.kind] ?? KIND_META.info!;
            const unreadRow = !n.read_at;
            return (
              <div
                key={n.id}
                className={`group flex items-start gap-3 py-3 border-b border-line last:border-b-0 ${unreadRow ? '-mx-2 px-2 bg-paper-sunk/40 rounded-sm' : ''}`}
              >
                <div className="mt-0.5">{meta.icon}</div>
                <button
                  type="button"
                  onClick={() => handleClick(n)}
                  className="flex-1 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] rounded-sm"
                >
                  <div className="flex items-center gap-2">
                    <p className="text-small text-ink font-medium truncate">{n.title}</p>
                    {unreadRow && (
                      <span className="shrink-0 h-1.5 w-1.5 rounded-pill bg-brass" aria-hidden />
                    )}
                  </div>
                  {n.body && <p className="text-caption text-ink-muted mt-0.5 line-clamp-2">{n.body}</p>}
                  <p className="text-micro text-ink-faint mt-1">{formatTime(n.created_at)}</p>
                </button>
                <button
                  type="button"
                  aria-label="Delete notification"
                  onClick={() => remove.mutate(n.id)}
                  className="text-ink-faint hover:text-state-danger opacity-0 group-hover:opacity-100 focus-visible:opacity-100 rounded-sm p-1 transition-opacity duration-fast focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
                >
                  <Trash size={14} weight="regular" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-micro text-ink-faint uppercase tracking-[0.08em] text-center mt-6">
        <StampBadge tone="draft">Last 50 notifications</StampBadge>
      </p>
    </Sheet>
  );
}