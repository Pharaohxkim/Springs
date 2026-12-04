do $$
begin
  if not has_table_privilege('authenticated', 'public.user_devices', 'select')
    or not has_table_privilege('authenticated', 'public.user_sessions', 'select') then
    raise exception 'Authenticated users are missing session/device read grants';
  end if;

  if not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'user_devices'
      and c.relrowsecurity
  ) or not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'user_sessions'
      and c.relrowsecurity
  ) then
    raise exception 'Session/device read grants require row-level security';
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'user_devices'
      and policyname = 'user_devices_read'
  ) or not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'user_sessions'
      and policyname = 'user_sessions_read'
  ) then
    raise exception 'Session/device tables are missing their read policies';
  end if;

  raise notice '✓ verify_sessions_devices: all checks passed';
end
$$;
