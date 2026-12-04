do $$
declare
  v_count int;
  v_has_primary_idx int;
  v_link_uniq int;
begin
  for v_count in
    select count(*) from information_schema.tables
    where table_schema = 'public' and table_name in ('guardians','student_guardians')
  loop
    if v_count < 2 then
      raise exception 'Expected 2 guardian tables, found %', v_count;
    end if;
  end loop;

  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename in ('guardians','student_guardians')
      and rowsecurity = true
  loop
    if v_count < 2 then
      raise exception 'RLS missing on % guardian table(s)', 2 - v_count;
    end if;
  end loop;

  select count(*) into v_has_primary_idx from pg_indexes
  where schemaname = 'public' and tablename = 'student_guardians'
    and indexname = 'student_guardians_primary_uniq';
  if v_has_primary_idx <> 1 then
    raise exception 'student_guardians_primary_uniq missing';
  end if;

  select count(*) into v_link_uniq from pg_indexes
  where schemaname = 'public' and tablename = 'student_guardians'
    and indexname = 'student_guardians_link_uniq';
  if v_link_uniq <> 1 then
    raise exception 'student_guardians_link_uniq missing';
  end if;

  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'people_list_guardians','people_search_guardians','people_get_guardian',
      'people_create_guardian','people_update_guardian',
      'people_link_guardian','people_unlink_guardian',
      'people_set_guardian_link_flags','people_create_and_link_guardian',
      'people_list_student_guardians','people_list_student_siblings',
      'people_list_guardian_account_candidates','people_set_guardian_account',
      'people_list_student_account_candidates','people_set_student_account',
      'people_get_my_student_schedule_context',
      'people_list_my_guardian_schedule_contexts'
    );
  if v_count < 17 then
    raise exception 'Expected 17 guardian, student account-link, and schedule-context RPCs, found %', v_count;
  end if;

  select count(*) into v_count
  from public.permissions
  where code in ('people.guardian.account_link', 'people.student.account_link')
    and domain = 'people'
    and scope_kind = 'global';
  if v_count <> 2 then
    raise exception 'Student or guardian account-link permission is missing';
  end if;

  raise notice '✓ verify_people_guardians: all checks passed';
end $$;