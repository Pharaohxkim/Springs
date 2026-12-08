do $$
declare
  v_count int;
  v_has_default int;
  v_generate_function text;
  v_room_list_function text;
  v_overview_function text;
  v_my_timetable_function text;
  v_publish_function text;
begin
  for v_count in
    select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'timetable_templates','timetable_periods','timetable_rooms',
        'timetable_stream_settings','timetable_versions','timetable_slots'
      )
  loop
    if v_count < 6 then
      raise exception 'Expected 6 timetable tables, found %', v_count;
    end if;
  end loop;

  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename like 'timetable_%'
      and rowsecurity = true
  loop
    if v_count < 6 then
      raise exception 'RLS missing on % timetable table(s)', 6 - v_count;
    end if;
  end loop;

  select count(*) into v_has_default
  from public.timetable_templates where is_default = true;
  if v_has_default <> 1 then
    raise exception 'Expected exactly one default template, found %', v_has_default;
  end if;

  select count(*) into v_count
  from public.permissions
  where code = 'teaching.timetable.read' and scope_kind = 'stream';
  if v_count <> 1 then
    raise exception 'teaching.timetable.read must be stream-scoped';
  end if;

  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'teaching_effective_template_for_stream','teaching_teacher_busy_cells',
      'teaching_room_busy_cells','teaching_list_timetable_templates',
      'teaching_get_timetable_template','teaching_create_timetable_template',
      'teaching_update_timetable_template','teaching_set_default_template',
      'teaching_set_period','teaching_delete_period',
      'teaching_list_timetable_rooms','teaching_create_timetable_room',
      'teaching_update_timetable_room','teaching_set_room_active',
      'teaching_assign_stream_template','teaching_timetable_overview',
      'teaching_get_stream_timetable_draft','teaching_upsert_slot',
      'teaching_clear_slot','teaching_clear_draft',
      'teaching_detect_timetable_conflicts','teaching_generate_draft',
      'teaching_publish_timetable','teaching_amend_from_published'
    );
  if v_count < 24 then
    raise exception 'Expected 24 timetable RPCs, found %', v_count;
  end if;

  select pg_get_functiondef(
    'public.teaching_publish_timetable(uuid,text)'::regprocedure
  ) into v_publish_function;
  if position('snapshot_room_name = (' in lower(v_publish_function)) = 0
     or position('where tr.id = ts.room_id' in lower(v_publish_function)) = 0
     or position('left join public.timetable_rooms tr on tr.id = ts.room_id'
       in lower(v_publish_function)) > 0 then
    raise exception 'Timetable publishing must snapshot room names without referencing the target alias from the FROM join';
  end if;

  select pg_get_functiondef(
    'public.teaching_generate_draft(uuid,text,integer,boolean)'::regprocedure
  ) into v_generate_function;
  if position(
    'select s.grade_id, g.sequence, y.locked_at'
    in lower(v_generate_function)
  ) > 0 then
    raise exception 'teaching_generate_draft must not assign the UUID grade_id to an integer';
  end if;

  select pg_get_functiondef(
    'public.teaching_list_timetable_rooms()'::regprocedure
  ) into v_room_list_function;
  if position('where r.is_active = true' in lower(v_room_list_function)) > 0 then
    raise exception 'teaching_list_timetable_rooms must include inactive rooms for reactivation';
  end if;

  select pg_get_functiondef(
    'public.teaching_timetable_overview()'::regprocedure
  ) into v_overview_function;
  if position(
    'teaching_can_view_stream_timetable'
    in lower(v_overview_function)
  ) = 0 then
    raise exception 'Timetable overview must enforce stream visibility';
  end if;
  if position(
    'teaching.timetable.read'
    in lower(v_overview_function)
  ) = 0 or position(
    'teaching.timetable.read_all'
    in lower(v_overview_function)
  ) > 0 then
    raise exception 'Timetable overview must use the scoped read permission, not read_all';
  end if;

  select pg_get_functiondef(
    'public.teaching_get_my_timetable(date)'::regprocedure
  ) into v_my_timetable_function;
  if position('super_admin' in lower(v_my_timetable_function)) = 0
     or position('principal' in lower(v_my_timetable_function)) = 0
     or position('deputy' in lower(v_my_timetable_function)) = 0
     or position('staff' in lower(v_my_timetable_function)) = 0
     or position('teaching_get_teacher_timetable' in lower(v_my_timetable_function)) = 0 then
    raise exception 'My timetable must return an empty schedule for non-teaching admin/staff roles and delegate teachers';
  end if;

  -- Default template has periods seeded
  if not exists (
    select 1 from public.timetable_periods p
    join public.timetable_templates t on t.id = p.template_id
    where t.is_default = true
  ) then
    raise exception 'Default template has no periods';
  end if;

  raise notice '✓ verify_teaching_timetable: all checks passed';
end $$;