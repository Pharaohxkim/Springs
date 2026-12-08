do $$
declare
  v_count int;
begin
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'user_preferences') then
    raise exception 'user_preferences missing';
  end if;

  select count(*) into v_count from pg_tables
  where schemaname = 'public' and tablename = 'user_preferences' and rowsecurity = true;
  if v_count != 1 then
    raise exception 'RLS not enabled on user_preferences';
  end if;

  if not has_table_privilege('authenticated', 'public.user_preferences', 'select')
    or not has_table_privilege('authenticated', 'public.user_preferences', 'insert')
    or not has_table_privilege('authenticated', 'public.user_preferences', 'update') then
    raise exception 'Authenticated users are missing user_preferences read/write grants';
  end if;

  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ensure_user_preferences'
      and has_function_privilege('authenticated', p.oid, 'execute')
  ) then
    raise exception 'ensure_user_preferences missing or not granted';
  end if;

  raise notice '✓ verify_foundation_settings: all checks passed';
end $$;