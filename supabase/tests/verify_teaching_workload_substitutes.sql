do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'teaching_list_teacher_workload',
      'teaching_profile_is_teaching',
      'teaching_list_substitute_candidates',
      'teaching_create_substitute',
      'teaching_list_substitutes',
      'teaching_get_substitute',
      'teaching_delete_substitute'
    );
  if v_count < 7 then
    raise exception 'Expected 7 workload/substitute RPCs, found %', v_count;
  end if;

  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'teaching_list_substitutes'
      and pg_get_functiondef(p.oid) like '%is_active%'
  ) then
    raise exception 'teaching_list_substitutes missing is_active computation';
  end if;

  raise notice '✓ verify_teaching_workload_substitutes: all checks passed';
end $$;