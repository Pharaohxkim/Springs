create or replace function public.teaching_list_timetable_rooms()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'teaching.timetable.read_all') then
    raise exception 'Missing teaching.timetable.read_all' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'name', r.name,
      'capacity', r.capacity,
      'room_type', r.room_type,
      'is_active', r.is_active
    ) order by r.name)
    from public.timetable_rooms r
  ), '[]'::jsonb);
end;
$$;
