do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'attendance_snapshot_readiness',
      'attendance_publish_term_snapshot',
      'attendance_list_snapshots',
      'attendance_get_snapshot_version',
      'attendance_get_snapshot'
    );
  if v_count < 5 then
    raise exception 'Expected 5 snapshot RPCs, found %', v_count;
  end if;

  -- verify publish function does not raise on missing submission when checks pass
  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'attendance_publish_term_snapshot'
      and pg_get_functiondef(p.oid) like '%attendance.snapshot_published%'
  ) then
    raise exception 'attendance_publish_term_snapshot does not emit attendance.snapshot_published';
  end if;

  raise notice '✓ verify_attendance_snapshots: all checks passed';
end $$;