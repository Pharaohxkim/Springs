create or replace function public.teaching_timetable_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'streams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'stream_id', s.id,
        'stream_name', s.name,
        'grade_id', s.grade_id,
        'grade_name', g.name,
        'grade_sequence', g.sequence,
        'year_id', s.year_id,
        'year_name', y.name,
        'has_draft', (
          select exists (
            select 1 from public.timetable_slots
            where stream_id = s.id and version_id is null
          )
        ),
        'published_version', (
          select jsonb_build_object(
            'id', tv.id,
            'version_number', tv.version_number,
            'published_at', tv.published_at
          )
          from public.timetable_versions tv
          where tv.stream_id = s.id
          order by tv.version_number desc
          limit 1
        ),
        'stale_slot_count', (
          select count(*)::int
          from public.timetable_slots ts
          join public.teaching_allocations ta on ta.id = ts.allocation_id
          where ts.stream_id = s.id
            and ts.version_id is not null
            and ts.version_id = (
              select id from public.timetable_versions
              where stream_id = s.id order by version_number desc limit 1
            )
            and (
              ts.snapshot_teacher_profile_id is distinct from ta.teacher_profile_id
              or ta.is_active = false
            )
        )
      ) order by g.sequence, s.name)
      from public.academic_streams s
      join public.academic_grades g on g.id = s.grade_id
      join public.academic_years y on y.id = s.year_id
      where s.is_active = true
        and public.teaching_can_view_stream_timetable(s.id)
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.teaching_timetable_overview() from public;
grant execute on function public.teaching_timetable_overview() to authenticated;
