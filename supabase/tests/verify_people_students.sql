-- verify_people_students.sql — Domain 2 Part 2.1 checks.
do $$
declare
  v_count         int;
  v_perm_count    int;
  v_has_fk        int;
  v_bucket        int;
begin
  -- 1. Tables present
  for v_count in
    select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in ('people_settings','students','student_stream_history')
  loop
    if v_count < 3 then
      raise exception 'Expected 3 people tables, found %', v_count;
    end if;
  end loop;

  -- 2. RLS enabled
  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename in ('people_settings','students','student_stream_history')
      and rowsecurity = true
  loop
    if v_count < 3 then
      raise exception 'RLS missing on % people table(s)', 3 - v_count;
    end if;
  end loop;

  -- 3. 5 new permissions present
  select count(*) into v_perm_count from public.permissions
  where code in (
    'people.student.medical.read','people.student.medical.update',
    'people.guardian.create','people.guardian.update','people.staff.deactivate'
  );
  if v_perm_count < 5 then
    raise exception 'Expected 5 new permissions, found %', v_perm_count;
  end if;

  -- 4. FK on academic_promotion_log
  select count(*) into v_has_fk from pg_constraint
  where conname = 'academic_promotion_log_student_fk';
  if v_has_fk <> 1 then
    raise exception 'academic_promotion_log_student_fk missing';
  end if;

  -- 5. Bucket exists
  select count(*) into v_bucket from storage.buckets
  where id = 'suzzie-springs-photos';
  if v_bucket <> 1 then
    raise exception 'Storage bucket suzzie-springs-photos missing';
  end if;

  -- 6. RPCs present
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'people_next_admission_number','people_get_student_current_stream',
      'people_list_students','people_list_alumni','people_get_student',
      'people_get_student_history','people_create_student',
      'people_update_student','people_transfer_student',
      'people_bulk_transfer_students','people_change_student_status',
      'people_set_student_photo'
    );
  if v_count < 12 then
    raise exception 'Expected 12 people RPCs, found %', v_count;
  end if;

  -- 7. people_settings singleton seeded
  if not exists (select 1 from public.people_settings where id = 1) then
    raise exception 'people_settings singleton row missing';
  end if;

  -- 8. Generated full_name works
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'students'
      and column_name = 'full_name'
      and is_generated = 'NEVER'
  ) then
    raise exception 'students.full_name is not a generated column';
  end if;

  -- 9. Partial unique index for one-active-stream
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'student_stream_history'
      and indexname = 'ssh_current_uniq'
  ) then
    raise exception 'ssh_current_uniq missing';
  end if;

  raise notice '✓ verify_people_students: all checks passed';
end $$;