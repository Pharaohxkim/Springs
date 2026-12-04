-- Device reads are restricted by the self/permission RLS policies from 0005.
grant select on table public.user_devices, public.user_sessions to authenticated;
