import { useState } from 'react';
import { Bell } from '@phosphor-icons/react';
import { IconButton } from '@/foundation/design/primitives/IconButton';
import { useUnreadCount } from './hooks/useNotifications';
import { NotificationsSheet } from './NotificationsSheet';

export function NotificationBell() {
  const { data: count = 0 } = useUnreadCount();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="relative">
        <IconButton
          aria-label={count > 0 ? `${count} unread notifications` : 'Notifications'}
          size="sm"
          onClick={() => setOpen(true)}
        >
          <Bell size={16} weight={count > 0 ? 'fill' : 'regular'} />
        </IconButton>
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-pill bg-state-danger text-ink-inverse text-micro font-semibold flex items-center justify-center leading-none"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </div>
      <NotificationsSheet open={open} onOpenChange={setOpen} />
    </>
  );
}