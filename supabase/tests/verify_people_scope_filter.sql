do $$
declare
  v_def text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_list_students';
  if v_def not like '%identity_get_my_scope%' then
    raise exception 'people_list_students does not call identity_get_my_scope';
  end if;

  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_list_alumni';
  if v_def not like '%identity_get_my_scope%' then
    raise exception 'people_list_alumni does not call identity_get_my_scope';
  end if;

  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_list_guardians';
  if v_def not like '%identity_get_my_scope%' then
    raise exception 'people_list_guardians does not call identity_get_my_scope';
  end if;

  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'people_search_guardians';
  if v_def not like '%identity_get_my_scope%' then
    raise exception 'people_search_guardians does not call identity_get_my_scope';
  end if;

  raise notice '✓ verify_people_scope_filter: all checks passed';
end $$;