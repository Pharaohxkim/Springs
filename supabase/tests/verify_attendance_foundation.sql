do $$
declare
  v_count int;
begin
  for v_count in
    select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'attendance_registers','attendance_marks','attendance_snapshots',
        'attendance_audit_batches','attendance_settings'
      )
  loop
    if v_count < 5 then
      raise exception 'Expected 5 attendance tables, found %', v_count;
    end if;
  end loop;

  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename like 'attendance_%'
      and rowsecurity = true
  loop
    if v_count < 5 then
      raise exception 'RLS missing on % attendance tables', 5 - v_count;
    end if;
  end loop;

  if not exists (select 1 from public.attendance_settings where id = 1) then
    raise exception 'attendance_settings singleton missing';
  end if;

  -- Bursar grant
  if not exists (
    select 1 from public.role_permissions rp
    join public.roles r on r.id = rp.role_id
    where r.code = 'bursar' and rp.permission_code = 'attendance.aggregate.read'
  ) then
    raise exception 'Bursar attendance.aggregate.read grant missing';
  end if;

  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'attendance_is_exam_week',
      'attendance_roster_for_date',
      'attendance_can_edit_stream',
      'attendance_can_read_stream',
      'attendance_list_registers',
      'attendance_get_register',
      'attendance_get_my_today',
      'attendance_open_register',
      'attendance_save_marks_batch',
      'attendance_submit_register',
      'attendance_reopen_register',
      'attendance_get_student_summary',
      'attendance_get_stream_summary',
      'attendance_list_audit'
    );
  if v_count < 14 then
    raise exception 'Expected 14 attendance RPCs, found %', v_count;
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'attendance_registers'
      and indexname = 'attendance_registers_uniq'
  ) then
    raise exception 'attendance_registers_uniq missing';
  end if;

  raise notice '✓ verify_attendance_foundation: all checks passed';
end $$;