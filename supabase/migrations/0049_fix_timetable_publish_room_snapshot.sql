create or replace function public.teaching_publish_timetable(
  p_stream_id uuid,
  p_notes     text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_locked timestamptz;
  v_draft_count int;
  v_conflicts jsonb;
  v_next_version int;
  v_version_id uuid;
  v_version_number int;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.publish') then
    raise exception 'Missing teaching.timetable.publish' using errcode = '42501';
  end if;

  select y.locked_at into v_locked
  from public.academic_streams s
  join public.academic_years y on y.id = s.year_id
  where s.id = p_stream_id;
  if v_locked is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  select count(*) into v_draft_count
  from public.timetable_slots
  where stream_id = p_stream_id and version_id is null;
  if v_draft_count = 0 then
    raise exception 'Cannot publish an empty draft. Generate or add slots first.'
      using errcode = '22023';
  end if;

  v_conflicts := public.teaching_detect_timetable_conflicts(p_stream_id);
  if (v_conflicts->>'blocking_count')::int > 0 then
    raise exception 'Cannot publish: % blocking conflict(s). Resolve them first.',
      v_conflicts->>'blocking_count'
      using errcode = '22023';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_next_version
  from public.timetable_versions where stream_id = p_stream_id;

  insert into public.timetable_versions
    (stream_id, version_number, published_by, notes)
  values
    (p_stream_id, v_next_version, v_actor, nullif(trim(p_notes), ''))
  returning id, version_number into v_version_id, v_version_number;

  update public.timetable_slots ts
  set version_id = v_version_id,
      snapshot_teacher_profile_id = ta.teacher_profile_id,
      snapshot_subject_id = ta.subject_id,
      snapshot_room_name = (
        select tr.name
        from public.timetable_rooms tr
        where tr.id = ts.room_id
      )
  from public.teaching_allocations ta
  where ts.allocation_id = ta.id
    and ts.stream_id = p_stream_id
    and ts.version_id is null;

  perform public.fn_permission_audit(
    'teaching.timetable.published', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('version_number', v_version_number, 'slot_count', v_draft_count)
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object(
      'kind', 'timetable.published',
      'stream_id', p_stream_id,
      'version_number', v_version_number
    )::text
  );

  return jsonb_build_object(
    'version_id', v_version_id,
    'version_number', v_version_number,
    'slot_count', v_draft_count
  );
end;
$$;

revoke all on function public.teaching_publish_timetable(uuid, text) from public;
grant execute on function public.teaching_publish_timetable(uuid, text) to authenticated;
