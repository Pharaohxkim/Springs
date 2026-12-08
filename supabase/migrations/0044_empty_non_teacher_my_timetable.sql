create or replace function public.teaching_get_my_timetable(p_week_start date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_role_name text;
  v_full_name text;
  v_week_start date;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.staff_records
    where profile_id = v_actor
  ) then
    return public.teaching_get_teacher_timetable(v_actor, p_week_start);
  end if;

  select r.name
  into v_role_name
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  where ur.user_id = v_actor
    and ur.revoked_at is null
    and r.code in ('super_admin', 'principal', 'deputy', 'staff')
  order by case r.code
    when 'super_admin' then 1
    when 'principal' then 2
    when 'deputy' then 3
    when 'staff' then 4
  end
  limit 1;

  if v_role_name is null then
    return public.teaching_get_teacher_timetable(v_actor, p_week_start);
  end if;

  select full_name
  into v_full_name
  from public.identity_profiles
  where id = v_actor;

  v_week_start := coalesce(
    p_week_start,
    current_date - (extract(isodow from current_date) - 1)::int
  );

  return jsonb_build_object(
    'teacher', jsonb_build_object(
      'profile_id', v_actor,
      'full_name', coalesce(v_full_name, v_role_name),
      'position', v_role_name,
      'employee_number', ''
    ),
    'week_start', v_week_start,
    'week_end', v_week_start + 5,
    'periods', '[]'::jsonb,
    'slots', '[]'::jsonb
  );
end;
$$;

revoke all on function public.teaching_get_my_timetable(date) from public;
grant execute on function public.teaching_get_my_timetable(date) to authenticated;
