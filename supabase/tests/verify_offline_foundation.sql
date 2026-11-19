do $$
declare
  v_count int;
  v_actor uuid := '00000000-0000-0000-0000-0000000000ff';
begin
  if not exists (select 1 from information_schema.tables
                 where table_schema = 'public' and table_name = 'smoke_notes') then
    raise exception 'smoke_notes table missing';
  end if;

  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'pull_tick') then
    raise exception 'pull_tick function missing';
  end if;

  select count(*) into v_count
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('create_smoke_note', 'update_smoke_note', 'delete_smoke_note', 'pull_tick')
    and has_function_privilege('authenticated', p.oid, 'execute');
  if v_count != 4 then
    raise exception 'Expected 4 smoke RPCs granted to authenticated, found %', v_count;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'smoke_notes'
  ) then
    raise exception 'smoke_notes not in realtime publication';
  end if;

  raise notice '✓ verify_offline_foundation: all checks passed';
end $$;