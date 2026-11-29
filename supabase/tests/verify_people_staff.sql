do $$
declare
  v_count int;
  v_has_profile_uniq int;
begin
  if to_regclass('public.staff_records') is null then
    raise exception 'staff_records missing';
  end if;

  if not exists (select 1 from pg_tables
    where schemaname = 'public' and tablename = 'staff_records' and rowsecurity = true) then
    raise exception 'RLS not enabled on staff_records';
  end if;

  select count(*) into v_has_profile_uniq from pg_indexes
  where schemaname = 'public' and tablename = 'staff_records'
    and indexname = 'staff_profile_uniq';
  if v_has_profile_uniq <> 1 then
    raise exception 'staff_profile_uniq missing';
  end if;

  -- people_settings extended
  if not exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'people_settings'
      and column_name = 'employee_prefix') then
    raise exception 'people_settings.employee_prefix missing';
  end if;
  if not exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'people_settings'
      and column_name = 'employee_next_sequence') then
    raise exception 'people_settings.employee_next_sequence missing';
  end if;

  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'people_next_employee_number','people_list_staff',
      'people_list_staff_departments','people_get_staff',
      'people_get_my_staff_record','people_list_unrecorded_staff_users',
      'people_create_staff','people_update_staff',
      'people_deactivate_staff','people_reactivate_staff'
    );
  if v_count < 10 then
    raise exception 'Expected 10 staff RPCs, found %', v_count;
  end if;

  raise notice '✓ verify_people_staff: all checks passed';
end $$;