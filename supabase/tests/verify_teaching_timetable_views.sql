do $$
declare
  v_count int;
  v_scope_def text;
  v_history_def text;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'teaching_can_view_stream_timetable',
      'teaching_get_stream_timetable',
      'teaching_get_teacher_timetable',
      'teaching_get_my_timetable',
      'teaching_get_stream_timetable_history',
      'teaching_get_version_slots'
    );
  if v_count < 6 then
    raise exception 'Expected 6 timetable view RPCs, found %', v_count;
  end if;

  -- Verify identity_get_my_scope unions class + subject streams
  select pg_get_functiondef(p.oid) into v_scope_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'identity_get_my_scope';

  if v_scope_def not like '%v_class_stream_ids%' then
    raise exception 'identity_get_my_scope does not reference v_class_stream_ids (bug fix not applied)';
  end if;

  if v_scope_def not like '%''is_scoped''%' then
    raise exception 'identity_get_my_scope does not return is_scoped';
  end if;

  if not exists (
    select 1
    from public.role_permissions rp
    join public.roles r on r.id = rp.role_id
    where r.code = 'guardian'
      and rp.permission_code = 'teaching.timetable.read'
  ) then
    raise exception 'guardian role is missing teaching.timetable.read';
  end if;

  select pg_get_functiondef(p.oid) into v_history_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'teaching_get_stream_timetable_history';

  if v_history_def not like '%Timetable history is not available for this role%' then
    raise exception 'Timetable history is not restricted for guardian/student roles';
  end if;

  raise notice '✓ verify_teaching_timetable_views: all checks passed';
end $$;