do $$
declare
  v_count int;
  v_result record;
begin
  -- Tables
  foreach v_count in array array[1] loop exit when true; end loop;

  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'app_logs') then
    raise exception 'app_logs missing';
  end if;
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'analytics_events') then
    raise exception 'analytics_events missing';
  end if;
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'client_errors') then
    raise exception 'client_errors missing';
  end if;
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'feature_flags') then
    raise exception 'feature_flags missing';
  end if;

  -- RLS on all four
  select count(*) into v_count from pg_tables
  where schemaname = 'public'
    and tablename in ('app_logs','analytics_events','client_errors','feature_flags')
    and rowsecurity = true;
  if v_count != 4 then
    raise exception 'RLS missing on observability tables (%/4)', v_count;
  end if;

  -- Realtime on feature_flags
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feature_flags'
  ) then
    raise exception 'feature_flags not in realtime publication';
  end if;

  -- RPCs granted to authenticated
  select count(*) into v_count
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'log_app_events', 'log_analytics_events', 'log_client_error',
      'describe_client_error', 'set_feature_flag'
    )
    and has_function_privilege('authenticated', p.oid, 'execute');
  if v_count != 5 then
    raise exception 'Expected 5 observability RPCs granted to authenticated, found %', v_count;
  end if;

  -- cleanup_observability must NOT be callable by authenticated
  if has_function_privilege('authenticated', 'public.cleanup_observability()'::regprocedure, 'execute') then
    raise exception 'cleanup_observability should not be callable by authenticated';
  end if;

  -- New permission seeded + granted to principal
  if not exists (select 1 from public.permissions where code = 'foundation.feature_flag.manage') then
    raise exception 'foundation.feature_flag.manage permission missing';
  end if;
  if not exists (
    select 1 from public.role_permissions rp
    join public.roles r on r.id = rp.role_id
    where r.code = 'principal' and rp.permission_code = 'foundation.feature_flag.manage'
  ) then
    raise exception 'principal missing foundation.feature_flag.manage';
  end if;

  -- Cleanup runs without error
  select * into v_result from public.cleanup_observability();

  raise notice '✓ verify_observability: all checks passed';
end $$;