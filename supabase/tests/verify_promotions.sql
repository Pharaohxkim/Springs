do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'academic_get_promotion_candidates','academic_plan_promotion',
      'academic_get_promotion_plan','academic_clear_promotion_plan',
      'academic_execute_promotion','people_list_stream_roster'
    );
  if v_count < 6 then
    raise exception 'Expected 6 promotion RPCs, found %', v_count;
  end if;

  -- Verify stubs are filled (function body should mention academic_promotion_log)
  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'academic_plan_promotion'
      and pg_get_functiondef(p.oid) like '%academic_promotion_log%'
  ) then
    raise exception 'academic_plan_promotion stub not filled';
  end if;
  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'academic_execute_promotion'
      and pg_get_functiondef(p.oid) like '%student_stream_history%'
  ) then
    raise exception 'academic_execute_promotion stub not filled';
  end if;

  raise notice '✓ verify_promotions: all checks passed';
end $$;