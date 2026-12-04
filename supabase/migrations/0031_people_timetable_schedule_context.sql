-- Keep Teaching's student and guardian home views behind the People public API.

create or replace function public.people_get_my_student_schedule_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_context jsonb;
begin
  if v_actor is null or not exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.school_id = public.ssa_school_id()
      and r.code = 'student'
  ) then
    return null;
  end if;

  select jsonb_build_object(
    'student_id', s.id,
    'student_name', s.full_name,
    'stream_id', st.id,
    'stream_name', st.name,
    'grade_name', g.name,
    'year_id', y.id,
    'year_name', y.name
  )
  into v_context
  from public.students s
  left join public.academic_streams st
    on st.id = s.current_stream_id
    and st.school_id = s.school_id
  left join public.academic_grades g
    on g.id = st.grade_id
    and g.school_id = st.school_id
  left join public.academic_years y
    on y.id = st.year_id
    and y.school_id = st.school_id
  where s.profile_id = v_actor
    and s.school_id = public.ssa_school_id()
    and s.status in ('active', 'suspended')
  order by s.created_at desc, s.id
  limit 1;

  return v_context;
end;
$$;

revoke all on function public.people_get_my_student_schedule_context() from public;
grant execute on function public.people_get_my_student_schedule_context() to authenticated;

create or replace function public.people_list_my_guardian_schedule_contexts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_contexts jsonb;
begin
  if v_actor is null or not exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.school_id = public.ssa_school_id()
      and r.code = 'guardian'
  ) then
    return '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'student_id', s.id,
        'student_name', s.full_name,
        'stream_id', st.id,
        'stream_name', st.name,
        'grade_name', g.name,
        'year_id', y.id,
        'year_name', y.name
      )
      order by s.full_name, s.id
    ),
    '[]'::jsonb
  )
  into v_contexts
  from public.guardians guardian
  join public.student_guardians sg
    on sg.guardian_id = guardian.id
    and sg.school_id = guardian.school_id
  join public.students s
    on s.id = sg.student_id
    and s.school_id = guardian.school_id
  left join public.academic_streams st
    on st.id = s.current_stream_id
    and st.school_id = s.school_id
  left join public.academic_grades g
    on g.id = st.grade_id
    and g.school_id = st.school_id
  left join public.academic_years y
    on y.id = st.year_id
    and y.school_id = st.school_id
  where guardian.profile_id = v_actor
    and guardian.school_id = public.ssa_school_id()
    and guardian.deleted_at is null
    and s.status in ('active', 'suspended');

  return v_contexts;
end;
$$;

revoke all on function public.people_list_my_guardian_schedule_contexts() from public;
grant execute on function public.people_list_my_guardian_schedule_contexts() to authenticated;
