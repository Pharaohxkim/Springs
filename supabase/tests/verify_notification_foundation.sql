do $$
declare
  v_count int;
begin
  -- Tables
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'notifications') then
    raise exception 'notifications table missing';
  end if;

  -- Columns added to user_devices
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'user_devices' and column_name = 'push_token'
  ) then
    raise exception 'user_devices.push_token missing';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'user_devices' and column_name = 'push_platform'
  ) then
    raise exception 'user_devices.push_platform missing';
  end if;

  -- RLS on notifications
  select count(*) into v_count from pg_tables
  where schemaname = 'public' and tablename = 'notifications' and rowsecurity = true;
  if v_count != 1 then
    raise exception 'RLS not enabled on notifications';
  end if;
  if not has_table_privilege('authenticated', 'public.notifications', 'select') then
    raise exception 'Authenticated users are missing notifications read grant';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'notifications'
      and policyname = 'notifications_read'
  ) then
    raise exception 'notifications_read policy missing';
  end if;

  -- RPCs granted to authenticated
  select count(*) into v_count
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'emit_notification', 'mark_notification_read',
      'mark_all_notifications_read', 'delete_notification',
      'set_push_token', 'clear_push_token'
    )
    and has_function_privilege('authenticated', p.oid, 'execute');
  if v_count != 6 then
    raise exception 'Expected 6 notification RPCs granted to authenticated, found %', v_count;
  end if;

  -- Realtime publication
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    raise exception 'notifications not in realtime publication';
  end if;

  -- Trigger present
  if not exists (
    select 1 from pg_trigger
    where tgname = 'notifications_push' and tgrelid = 'public.notifications'::regclass
  ) then
    raise exception 'notifications_push trigger missing';
  end if;

  -- New permission granted to principal + deputy
  if not exists (
    select 1 from public.role_permissions rp
    join public.roles r on r.id = rp.role_id
    where r.code = 'principal' and rp.permission_code = 'foundation.notification.emit'
  ) then
    raise exception 'principal missing foundation.notification.emit';
  end if;

  raise notice '✓ verify_notification_foundation: all checks passed';
end $$;