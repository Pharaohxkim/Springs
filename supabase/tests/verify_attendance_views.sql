do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'attendance_current_term_id',
      'attendance_get_student_daily_trail',
      'attendance_get_my_children_attendance'
    );
  if v_count < 3 then
    raise exception 'Expected 3 attendance view RPCs, found %', v_count;
  end if;

  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'assessment_fetch_attendance_for_publish'
  ) then
    raise exception 'assessment_fetch_attendance_for_publish missing';
  end if;

  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'assessment_publish_exam'
      and pg_get_functiondef(p.oid) like '%attendance_summary%'
  ) then
    raise exception 'assessment_publish_exam does not include attendance_summary';
  end if;

  raise notice '✓ verify_attendance_views: all checks passed';
end $$;