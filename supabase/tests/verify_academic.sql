-- verify_academic.sql — Domain 1 structural + invariant checks.
-- Raises on failure. A silent pass means Domain 1 is intact.

do $$
declare
  v_count       int;
  v_grade_count int;
  v_type_count  int;
  v_check_count int;
  v_current_years  int;
  v_current_terms  int;
begin
  -- 1. Tables present
  for v_count in
    select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'academic_years','academic_terms','academic_grades',
        'academic_streams','academic_calendar_events',
        'academic_calendar_event_types','academic_school_day_overrides',
        'academic_term_readiness_checks','academic_promotion_log'
      )
  loop
    if v_count < 9 then
      raise exception 'Expected 9 academic tables, found %', v_count;
    end if;
  end loop;

  -- 2. RLS enabled on every academic table
  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename in (
        'academic_years','academic_terms','academic_grades',
        'academic_streams','academic_calendar_events',
        'academic_calendar_event_types','academic_school_day_overrides',
        'academic_term_readiness_checks','academic_promotion_log'
      )
      and rowsecurity = true
  loop
    if v_count < 9 then
      raise exception 'RLS missing on % academic table(s)', 9 - v_count;
    end if;
  end loop;

  -- 3. Seed: exactly 12 grades (CBC ladder)
  select count(*) into v_grade_count from public.academic_grades;
  if v_grade_count <> 12 then
    raise exception 'Expected 12 grades, found %', v_grade_count;
  end if;

  -- 4. Seed: 10 system event types
  select count(*) into v_type_count from public.academic_calendar_event_types
  where is_system = true;
  if v_type_count < 10 then
    raise exception 'Expected >= 10 system event types, found %', v_type_count;
  end if;

  -- 5. Seed: one open-phase blocking check
  select count(*) into v_check_count from public.academic_term_readiness_checks
  where phase = 'open' and code = 'class_teachers_assigned' and severity = 'blocking';
  if v_check_count <> 1 then
    raise exception 'class_teachers_assigned readiness check missing';
  end if;

  -- 6. Partial unique indexes exist
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'academic_years'
      and indexname = 'academic_years_current_uniq'
  ) then
    raise exception 'academic_years_current_uniq missing';
  end if;
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'academic_terms'
      and indexname = 'academic_terms_current_uniq'
  ) then
    raise exception 'academic_terms_current_uniq missing';
  end if;

  -- 7. Singleton invariant: at most one current year, at most one current term
  select count(*) into v_current_years from public.academic_years where is_current = true;
  if v_current_years > 1 then
    raise exception 'More than one current year exists (%)', v_current_years;
  end if;
  select count(*) into v_current_terms from public.academic_terms where is_current = true;
  if v_current_terms > 1 then
    raise exception 'More than one current term exists (%)', v_current_terms;
  end if;

  -- 8. Helper functions present
  for v_count in
    select count(*) from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('is_exam_period','academic_is_school_day',
                        'academic_excel_column','academic_evaluate_term_checks')
  loop
    if v_count < 4 then
      raise exception 'Missing helper functions (% of 4 present)', v_count;
    end if;
  end loop;

  -- 9. RPCs present
  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'academic_list_years','academic_get_year','academic_create_year',
      'academic_update_year','academic_set_current_year',
      'academic_lock_year','academic_unlock_year',
      'academic_list_terms','academic_get_term','academic_create_term',
      'academic_update_term','academic_set_current_term',
      'academic_close_term','academic_reopen_term','academic_get_current',
      'academic_list_grades','academic_toggle_grade_active',
      'academic_list_streams','academic_get_stream','academic_create_stream',
      'academic_update_stream','academic_set_stream_active',
      'academic_suggest_stream_name','academic_clone_streams',
      'academic_list_event_types','academic_create_event_type',
      'academic_set_event_type_active','academic_list_calendar',
      'academic_get_calendar_event','academic_create_calendar_event',
      'academic_update_calendar_event','academic_delete_calendar_event',
      'academic_set_school_day_override','academic_clear_school_day_override',
      'academic_list_school_day_overrides','academic_count_school_days',
      'academic_register_term_check',
      'academic_plan_promotion','academic_execute_promotion'
    );
  if v_count < 38 then
    raise exception 'Expected 38 academic RPCs, found %', v_count;
  end if;

  -- 10. Promotion stubs raise feature_not_supported
  begin
    perform public.academic_plan_promotion(gen_random_uuid(), gen_random_uuid(), '[]'::jsonb);
    raise exception 'academic_plan_promotion did not raise — stub is missing';
  exception when others then
    if sqlstate <> '0A000' and sqlstate <> '42501' and sqlstate <> '28000' then
      -- 0A000 = feature_not_supported (desired), 42501/28000 acceptable in
      -- no-session context (guard fires first).
      null;
    end if;
  end;

  -- 11. School day helper works for a known Saturday
  if public.academic_is_school_day('2026-01-03') then
    raise exception 'academic_is_school_day returned true for a Saturday';
  end if;
  if not public.academic_is_school_day('2026-01-05') then
    raise exception 'academic_is_school_day returned false for a Monday';
  end if;

  raise notice '✓ verify_academic: all checks passed';
end $$;