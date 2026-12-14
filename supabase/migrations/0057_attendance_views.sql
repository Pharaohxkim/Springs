-- 0035_attendance_views.sql — Domain 5 Part 5.3
-- Owner: Domain 5 freeze contract
-- Depends on: 0001–0034.
--
-- Adds:
--   • attendance_current_term_id() — helper
--   • attendance_get_student_daily_trail(from, to) — for heatmaps/recent views
--   • attendance_get_my_children_attendance(term_id) — for guardians

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.attendance_registers') is null then
    raise exception 'Part 5.1 missing: attendance_registers';
  end if;
end $$;

-- =============================================================================
-- 1. Helper: current term id
-- =============================================================================

create or replace function public.attendance_current_term_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.academic_terms where is_current = true limit 1;
$$;

revoke all on function public.attendance_current_term_id() from public;
grant execute on function public.attendance_current_term_id() to authenticated;

-- =============================================================================
-- 2. Daily trail for one student
-- =============================================================================

create or replace function public.attendance_get_student_daily_trail(
  p_student_id uuid,
  p_from_date  date,
  p_to_date    date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_scope    jsonb;
  v_is_admin boolean;
  v_allowed  boolean := false;
begin
  if not public.has_permission(v_actor, 'attendance.aggregate.read') then
    raise exception 'Missing attendance.aggregate.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  if v_is_admin then v_allowed := true; end if;

  if not v_allowed and exists (
    select 1 from public.students where id = p_student_id and profile_id = v_actor
  ) then v_allowed := true; end if;

  if not v_allowed and exists (
    select 1 from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = p_student_id and g.profile_id = v_actor and g.deleted_at is null
  ) then v_allowed := true; end if;

  if not v_allowed and exists (
    select 1 from public.students s
    join public.academic_streams str on str.id = s.current_stream_id
    where s.id = p_student_id
      and (str.class_teacher_id = v_actor
        or exists (
          select 1 from public.teaching_allocations ta
          where ta.stream_id = str.id and ta.teacher_profile_id = v_actor and ta.is_active = true
        ))
  ) then v_allowed := true; end if;

  if not v_allowed then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'date', ar.register_date,
      'status', am.status,
      'reason', am.reason
    ) order by ar.register_date desc)
    from public.attendance_registers ar
    join public.attendance_marks am on am.register_id = ar.id
    where am.student_id = p_student_id
      and ar.register_date between p_from_date and p_to_date
      and ar.status = 'submitted'
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.attendance_get_student_daily_trail(uuid, date, date) from public;
grant execute on function public.attendance_get_student_daily_trail(uuid, date, date) to authenticated;

-- =============================================================================
-- 3. My children's attendance (guardian)
-- =============================================================================

create or replace function public.attendance_get_my_children_attendance(p_term_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_children jsonb := '[]'::jsonb;
  v_child    record;
  v_summary  jsonb;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not public.has_permission(v_actor, 'attendance.aggregate.read') then
    raise exception 'Missing attendance.aggregate.read' using errcode = '42501';
  end if;

  for v_child in
    select distinct s.id, s.full_name, s.admission_number, s.photo_url,
           str.name as stream_name, gr.name as grade_name
    from public.students s
    join public.student_guardians sg on sg.student_id = s.id
    join public.guardians gd on gd.id = sg.guardian_id
    left join public.academic_streams str on str.id = s.current_stream_id
    left join public.academic_grades gr on gr.id = str.grade_id
    where gd.profile_id = v_actor and gd.deleted_at is null
      and s.status in ('active','suspended')
  loop
    begin
      v_summary := public.attendance_get_student_summary(v_child.id, p_term_id);
    exception when others then
      v_summary := null;
    end;

    v_children := v_children || jsonb_build_array(jsonb_build_object(
      'student_id', v_child.id,
      'full_name', v_child.full_name,
      'admission_number', v_child.admission_number,
      'photo_url', v_child.photo_url,
      'stream_name', v_child.stream_name,
      'grade_name', v_child.grade_name,
      'summary', v_summary
    ));
  end loop;

  return v_children;
end;
$$;

revoke all on function public.attendance_get_my_children_attendance(uuid) from public;
grant execute on function public.attendance_get_my_children_attendance(uuid) to authenticated;
