-- Notifications are visible only to their owner under notifications_read RLS.
grant select on table public.notifications to authenticated;
