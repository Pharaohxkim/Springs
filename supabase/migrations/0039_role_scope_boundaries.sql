-- 0039_role_scope_boundaries.sql
-- Enforce teacher-specific visibility at the RPC boundary and expose distinct
-- permissions for full profiles, school-wide subjects, and timetable admin.

insert into public.permissions (code, domain, scope_kind, description) values
  ('people.student.profile.read', 'people', 'global', 'Read detailed student profiles'),
  ('teaching.subject.read_all', 'teaching', 'global', 'Read the full school subject catalog'),
  ('teaching.timetable.read_all', 'teaching', 'global', 'Read school-wide timetable configuration and status')
on conflict (code) do nothing;

-- Keep existing profile access for roles that already read students, except
-- Subject Teacher. That role receives roster access only unless granted more.
insert into public.role_permissions (role_id, permission_code)
select r.id, 'people.student.profile.read'
from public.roles r
where r.code <> 'subject_teacher'
  and exists (
    select 1
    from public.role_permissions rp
    where rp.role_id = r.id and rp.permission_code = 'people.student.read'
  )
on conflict do nothing;

-- Preserve the existing full catalog for non-subject-teacher roles.
insert into public.role_permissions (role_id, permission_code)
select r.id, 'teaching.subject.read_all'
from public.roles r
where r.code <> 'subject_teacher'
  and exists (
    select 1
    from public.role_permissions rp
    where rp.role_id = r.id and rp.permission_code = 'teaching.subject.read'
  )
on conflict do nothing;

-- Planners who can generate or amend timetables need the global overview.
insert into public.role_permissions (role_id, permission_code)
select r.id, 'teaching.timetable.read_all'
from public.roles r
where exists (
    select 1
    from public.role_permissions read_grant
    where read_grant.role_id = r.id
      and read_grant.permission_code = 'teaching.timetable.read'
  )
  and (
    r.code in ('principal', 'deputy')
    or exists (
      select 1
      from public.role_permissions planner_grant
      where planner_grant.role_id = r.id
        and planner_grant.permission_code in ('teaching.timetable.generate', 'teaching.timetable.amend')
    )
  )
on conflict do nothing;

-- Keep the existing combined scope for general student/timetable authorization,
-- while exposing the two relationships separately to role-aware screens.
alter function public.identity_get_my_scope() rename to identity_get_my_scope_scope_base_0039;
revoke all on function public.identity_get_my_scope_scope_base_0039() from public, anon, authenticated;

create function public.identity_get_my_scope()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_scope jsonb;
  v_is_scoped boolean;
  v_class_teacher_stream_ids uuid[] := '{}';
  v_subject_teacher_stream_ids uuid[] := '{}';
begin
  v_scope := public.identity_get_my_scope_scope_base_0039();
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);

  select coalesce(array_agg(s.id order by s.id), '{}')
  into v_class_teacher_stream_ids
  from public.academic_streams s
  where s.class_teacher_id = auth.uid() and s.is_active = true;

  select coalesce(array_agg(distinct ta.stream_id order by ta.stream_id), '{}')
  into v_subject_teacher_stream_ids
  from public.teaching_allocations ta
  where ta.teacher_profile_id = auth.uid() and ta.is_active = true;

  return v_scope || jsonb_build_object(
    'is_scoped', v_is_scoped,
    'class_teacher_stream_ids', to_jsonb(v_class_teacher_stream_ids),
    'subject_teacher_stream_ids', to_jsonb(v_subject_teacher_stream_ids)
  );
end;
$$;

revoke all on function public.identity_get_my_scope() from public;
grant execute on function public.identity_get_my_scope() to authenticated;

-- Subject catalog: normal teachers receive only subjects they actively teach.
alter function public.teaching_list_subjects(text, uuid, boolean, boolean)
  rename to teaching_list_subjects_scope_base_0039;
revoke all on function public.teaching_list_subjects_scope_base_0039(text, uuid, boolean, boolean)
  from public, anon, authenticated;

create function public.teaching_list_subjects(
  p_search text default null,
  p_grade_id uuid default null,
  p_academic_only boolean default null,
  p_include_inactive boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_subject_ids uuid[] := '{}';
  v_subjects jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  v_subjects := public.teaching_list_subjects_scope_base_0039(
    p_search, p_grade_id, p_academic_only, p_include_inactive
  );
  if public.has_permission(v_actor, 'teaching.subject.read_all') then
    return v_subjects;
  end if;

  select coalesce(array_agg(distinct ta.subject_id), '{}')
  into v_subject_ids
  from public.teaching_allocations ta
  where ta.teacher_profile_id = v_actor and ta.is_active = true;

  return coalesce((
    select jsonb_agg(entry.item order by entry.ordinality)
    from jsonb_array_elements(v_subjects) with ordinality as entry(item, ordinality)
    where (entry.item->>'id')::uuid = any(v_subject_ids)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_subjects(text, uuid, boolean, boolean) from public;
grant execute on function public.teaching_list_subjects(text, uuid, boolean, boolean) to authenticated;

alter function public.teaching_get_subject(uuid) rename to teaching_get_subject_scope_base_0039;
revoke all on function public.teaching_get_subject_scope_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_get_subject(p_subject_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out jsonb;
  v_grade_assignments jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  if not public.has_permission(v_actor, 'teaching.subject.read_all')
     and not exists (
       select 1
       from public.teaching_allocations ta
       where ta.subject_id = p_subject_id
         and ta.teacher_profile_id = v_actor
         and ta.is_active = true
     ) then
    raise exception 'Subject not found' using errcode = '02000';
  end if;

  v_out := public.teaching_get_subject_scope_base_0039(p_subject_id);
  if public.has_permission(v_actor, 'teaching.subject.read_all') then
    return v_out;
  end if;

  select coalesce(jsonb_agg(entry.item order by entry.ordinality), '[]'::jsonb)
  into v_grade_assignments
  from jsonb_array_elements(coalesce(v_out->'grade_assignments', '[]'::jsonb))
    with ordinality as entry(item, ordinality)
  where exists (
    select 1
    from public.teaching_allocations ta
    join public.academic_streams s on s.id = ta.stream_id
    where ta.teacher_profile_id = v_actor
      and ta.subject_id = p_subject_id
      and ta.is_active = true
      and s.grade_id = (entry.item->>'grade_id')::uuid
  );

  return jsonb_set(v_out, '{grade_assignments}', v_grade_assignments, true);
end;
$$;

revoke all on function public.teaching_get_subject(uuid) from public;
grant execute on function public.teaching_get_subject(uuid) to authenticated;

alter function public.teaching_list_grade_subject_matrix()
  rename to teaching_list_grade_subject_matrix_scope_base_0039;
revoke all on function public.teaching_list_grade_subject_matrix_scope_base_0039()
  from public, anon, authenticated;

create function public.teaching_list_grade_subject_matrix()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'teaching.subject.read_all') then
    raise exception 'Missing teaching.subject.read_all' using errcode = '42501';
  end if;
  return public.teaching_list_grade_subject_matrix_scope_base_0039();
end;
$$;

revoke all on function public.teaching_list_grade_subject_matrix() from public;
grant execute on function public.teaching_list_grade_subject_matrix() to authenticated;

alter function public.teaching_get_curriculum_for_stream(uuid)
  rename to teaching_get_curriculum_for_stream_scope_base_0039;
revoke all on function public.teaching_get_curriculum_for_stream_scope_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_get_curriculum_for_stream(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_stream_ids uuid[];
  v_is_admin boolean;
  v_curriculum jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  select coalesce(array_agg(value::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb));

  if not v_is_admin and not (p_stream_id = any(v_stream_ids)) then
    raise exception 'Not authorized for this stream' using errcode = '42501';
  end if;

  v_curriculum := public.teaching_get_curriculum_for_stream_scope_base_0039(p_stream_id);
  if public.has_permission(v_actor, 'teaching.subject.read_all') then
    return v_curriculum;
  end if;

  return coalesce((
    select jsonb_agg(entry.item order by entry.ordinality)
    from jsonb_array_elements(v_curriculum) with ordinality as entry(item, ordinality)
    where exists (
      select 1
      from public.teaching_allocations ta
      where ta.stream_id = p_stream_id
        and ta.subject_id = (entry.item->>'subject_id')::uuid
        and ta.teacher_profile_id = v_actor
        and ta.is_active = true
    )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_get_curriculum_for_stream(uuid) from public;
grant execute on function public.teaching_get_curriculum_for_stream(uuid) to authenticated;

-- Allocation list and detail: a subject teacher sees only their own rows;
-- class teachers see the teaching team only inside their own homeroom streams.
alter function public.teaching_list_allocations(uuid, uuid, uuid, uuid, uuid, boolean)
  rename to teaching_list_allocations_scope_base_0039;
revoke all on function public.teaching_list_allocations_scope_base_0039(uuid, uuid, uuid, uuid, uuid, boolean)
  from public, anon, authenticated;

create function public.teaching_list_allocations(
  p_year_id uuid default null,
  p_grade_id uuid default null,
  p_stream_id uuid default null,
  p_subject_id uuid default null,
  p_teacher_id uuid default null,
  p_active boolean default true
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_is_admin boolean;
  v_class_stream_ids uuid[];
  v_result jsonb;
  v_items jsonb;
  v_streams_meta jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  v_result := public.teaching_list_allocations_scope_base_0039(
    p_year_id, p_grade_id, p_stream_id, p_subject_id, p_teacher_id, p_active
  );
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  if v_is_admin or public.has_permission(v_actor, 'teaching.allocation.manage') then
    return v_result;
  end if;

  select coalesce(array_agg(value::uuid), '{}')
  into v_class_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'class_teacher_stream_ids', '[]'::jsonb));

  select coalesce(jsonb_agg(entry.item order by entry.ordinality), '[]'::jsonb)
  into v_items
  from jsonb_array_elements(coalesce(v_result->'items', '[]'::jsonb))
    with ordinality as entry(item, ordinality)
  where (entry.item->>'teacher_profile_id')::uuid = v_actor
     or (entry.item->>'stream_id')::uuid = any(v_class_stream_ids);

  select coalesce(jsonb_agg(entry.item order by entry.ordinality), '[]'::jsonb)
  into v_streams_meta
  from jsonb_array_elements(coalesce(v_result->'streams_meta', '[]'::jsonb))
    with ordinality as entry(item, ordinality)
  where (entry.item->>'stream_id')::uuid = any(
    array(
      select value::uuid
      from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb))
    )
  );

  return jsonb_set(
    jsonb_set(
      jsonb_set(v_result, '{items}', v_items, true),
      '{streams_meta}', v_streams_meta, true
    ),
    '{total}', to_jsonb(jsonb_array_length(v_items)), true
  );
end;
$$;

revoke all on function public.teaching_list_allocations(uuid, uuid, uuid, uuid, uuid, boolean) from public;
grant execute on function public.teaching_list_allocations(uuid, uuid, uuid, uuid, uuid, boolean) to authenticated;

alter function public.teaching_get_stream_allocation_summary(uuid)
  rename to teaching_get_stream_allocation_summary_scope_base_0039;
revoke all on function public.teaching_get_stream_allocation_summary_scope_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_get_stream_allocation_summary(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_is_admin boolean;
  v_class_stream_ids uuid[];
  v_full_stream boolean;
  v_result jsonb;
  v_subjects jsonb;
  v_summary jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  v_result := public.teaching_get_stream_allocation_summary_scope_base_0039(p_stream_id);
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  select coalesce(array_agg(value::uuid), '{}')
  into v_class_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'class_teacher_stream_ids', '[]'::jsonb));

  v_full_stream := v_is_admin
    or public.has_permission(v_actor, 'teaching.allocation.manage')
    or p_stream_id = any(v_class_stream_ids);

  if v_full_stream then
    return v_result;
  end if;

  select coalesce(jsonb_agg(entry.item order by entry.ordinality), '[]'::jsonb)
  into v_subjects
  from jsonb_array_elements(coalesce(v_result->'subjects', '[]'::jsonb))
    with ordinality as entry(item, ordinality)
  where (entry.item->>'teacher_profile_id')::uuid = v_actor;

  select jsonb_build_object(
    'total_subjects', count(*),
    'assigned_count', count(*) filter (where entry.item->>'allocation_id' is not null),
    'total_periods_suggested', coalesce(sum((entry.item->>'suggested_periods')::int)
      filter (where coalesce((entry.item->>'is_optional')::boolean, false) = false), 0),
    'total_periods_assigned', coalesce(sum((entry.item->>'periods_per_week')::int)
      filter (where entry.item->>'allocation_id' is not null), 0)
  )
  into v_summary
  from jsonb_array_elements(v_subjects) as entry(item);

  return jsonb_set(
    jsonb_set(
      jsonb_set(v_result, '{subjects}', v_subjects, true),
      '{summary}', v_summary, true
    ),
    '{summary,total_subjects}', to_jsonb(jsonb_array_length(v_subjects)), true
  );
end;
$$;

revoke all on function public.teaching_get_stream_allocation_summary(uuid) from public;
grant execute on function public.teaching_get_stream_allocation_summary(uuid) to authenticated;

alter function public.teaching_get_allocation(uuid) rename to teaching_get_allocation_scope_base_0039;
revoke all on function public.teaching_get_allocation_scope_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_get_allocation(p_allocation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_is_admin boolean;
  v_class_stream_ids uuid[];
  v_stream_id uuid;
  v_teacher_id uuid;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  select ta.stream_id, ta.teacher_profile_id
  into v_stream_id, v_teacher_id
  from public.teaching_allocations ta
  where ta.id = p_allocation_id;
  if v_stream_id is null then
    raise exception 'Allocation not found' using errcode = '02000';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  select coalesce(array_agg(value::uuid), '{}')
  into v_class_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'class_teacher_stream_ids', '[]'::jsonb));

  if not v_is_admin
     and not public.has_permission(v_actor, 'teaching.allocation.manage')
     and v_teacher_id is distinct from v_actor
     and not (v_stream_id = any(v_class_stream_ids)) then
    raise exception 'Not authorized for this allocation' using errcode = '42501';
  end if;

  return public.teaching_get_allocation_scope_base_0039(p_allocation_id);
end;
$$;

revoke all on function public.teaching_get_allocation(uuid) from public;
grant execute on function public.teaching_get_allocation(uuid) to authenticated;

-- Student details require a separate profile permission. Medical and guardian
-- data remain independently controlled by their existing permissions.
alter function public.people_list_students(text, uuid, uuid, text, boolean, integer, integer)
  rename to people_list_students_scope_base_0039;
revoke all on function public.people_list_students_scope_base_0039(text, uuid, uuid, text, boolean, integer, integer)
  from public, anon, authenticated;

create function public.people_list_students(
  p_search text,
  p_stream_id uuid,
  p_grade_id uuid,
  p_status text,
  p_include_exited boolean default false,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_result jsonb;
  v_items jsonb;
  v_can_profile boolean;
  v_can_medical boolean;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  v_result := public.people_list_students_scope_base_0039(
    p_search, p_stream_id, p_grade_id, p_status, p_include_exited, p_limit, p_offset
  );
  v_can_profile := public.has_permission(v_actor, 'people.student.profile.read');
  v_can_medical := public.has_permission(v_actor, 'people.student.medical.read');

  select coalesce(jsonb_agg(
    entry.item || jsonb_build_object(
      'date_of_birth', case when v_can_profile then entry.item->'date_of_birth' else 'null'::jsonb end,
      'age', case when v_can_profile then entry.item->'age' else 'null'::jsonb end,
      'gender', case when v_can_profile then entry.item->'gender' else 'null'::jsonb end,
      'photo_url', case when v_can_profile then entry.item->'photo_url' else 'null'::jsonb end,
      'enrolled_on', case when v_can_profile then entry.item->'enrolled_on' else 'null'::jsonb end,
      'exited_on', case when v_can_profile then entry.item->'exited_on' else 'null'::jsonb end,
      'exit_reason', case when v_can_profile then entry.item->'exit_reason' else 'null'::jsonb end,
      'medical_alert', case when v_can_medical then entry.item->'medical_alert' else 'false'::jsonb end
    ) order by entry.ordinality
  ), '[]'::jsonb)
  into v_items
  from jsonb_array_elements(coalesce(v_result->'items', '[]'::jsonb))
    with ordinality as entry(item, ordinality);

  return jsonb_set(v_result, '{items}', v_items, true);
end;
$$;

revoke all on function public.people_list_students(text, uuid, uuid, text, boolean, integer, integer) from public;
grant execute on function public.people_list_students(text, uuid, uuid, text, boolean, integer, integer) to authenticated;

alter function public.people_list_alumni(text, integer, integer, integer)
  rename to people_list_alumni_profile_base_0039;
revoke all on function public.people_list_alumni_profile_base_0039(text, integer, integer, integer)
  from public, anon, authenticated;

create function public.people_list_alumni(
  p_search text default null,
  p_exit_year integer default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.read')
     or not public.has_permission(auth.uid(), 'people.student.profile.read') then
    raise exception 'Missing people.student.profile.read' using errcode = '42501';
  end if;
  return public.people_list_alumni_profile_base_0039(p_search, p_exit_year, p_limit, p_offset);
end;
$$;

revoke all on function public.people_list_alumni(text, integer, integer, integer) from public;
grant execute on function public.people_list_alumni(text, integer, integer, integer) to authenticated;

alter function public.people_list_stream_roster(uuid)
  rename to people_list_stream_roster_scope_base_0039;
revoke all on function public.people_list_stream_roster_scope_base_0039(uuid)
  from public, anon, authenticated;

create function public.people_list_stream_roster(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_roster jsonb;
  v_can_profile boolean;
  v_can_medical boolean;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;
  if not public.identity_can_access_stream(p_stream_id) then
    raise exception 'Not authorized for this stream' using errcode = '42501';
  end if;

  v_roster := public.people_list_stream_roster_scope_base_0039(p_stream_id);
  v_can_profile := public.has_permission(v_actor, 'people.student.profile.read');
  v_can_medical := public.has_permission(v_actor, 'people.student.medical.read');

  return coalesce((
    select jsonb_agg(
      entry.item || jsonb_build_object(
        'photo_url', case when v_can_profile then entry.item->'photo_url' else 'null'::jsonb end,
        'medical_alert', case when v_can_medical then entry.item->'medical_alert' else 'false'::jsonb end
      ) order by entry.ordinality
    )
    from jsonb_array_elements(coalesce(v_roster, '[]'::jsonb))
      with ordinality as entry(item, ordinality)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_stream_roster(uuid) from public;
grant execute on function public.people_list_stream_roster(uuid) to authenticated;

alter function public.people_get_student(uuid) rename to people_get_student_profile_base_0039;
revoke all on function public.people_get_student_profile_base_0039(uuid)
  from public, anon, authenticated;

create function public.people_get_student(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read')
     or not public.has_permission(v_actor, 'people.student.profile.read') then
    raise exception 'Missing people.student.profile.read' using errcode = '42501';
  end if;
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;

  v_out := public.people_get_student_profile_base_0039(p_student_id);
  if not public.has_permission(v_actor, 'people.student.medical.read') then
    v_out := jsonb_set(v_out, '{medical_alert}', 'false'::jsonb, true);
    v_out := jsonb_set(v_out, '{medical_notes}', 'null'::jsonb, true);
    v_out := jsonb_set(v_out, '{medical_notes_visible}', 'false'::jsonb, true);
  end if;
  return v_out;
end;
$$;

revoke all on function public.people_get_student(uuid) from public;
grant execute on function public.people_get_student(uuid) to authenticated;

alter function public.people_get_student_history(uuid)
  rename to people_get_student_history_profile_base_0039;
revoke all on function public.people_get_student_history_profile_base_0039(uuid)
  from public, anon, authenticated;

create function public.people_get_student_history(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.profile.read') then
    raise exception 'Missing people.student.profile.read' using errcode = '42501';
  end if;
  return public.people_get_student_history_profile_base_0039(p_student_id);
end;
$$;

revoke all on function public.people_get_student_history(uuid) from public;
grant execute on function public.people_get_student_history(uuid) to authenticated;

alter function public.people_get_student_current_stream(uuid)
  rename to people_get_student_current_stream_profile_base_0039;
revoke all on function public.people_get_student_current_stream_profile_base_0039(uuid)
  from public, anon, authenticated;

create function public.people_get_student_current_stream(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.profile.read') then
    raise exception 'Missing people.student.profile.read' using errcode = '42501';
  end if;
  return public.people_get_student_current_stream_profile_base_0039(p_student_id);
end;
$$;

revoke all on function public.people_get_student_current_stream(uuid) from public;
grant execute on function public.people_get_student_current_stream(uuid) to authenticated;

alter function public.people_list_student_siblings(uuid)
  rename to people_list_student_siblings_profile_base_0039;
revoke all on function public.people_list_student_siblings_profile_base_0039(uuid)
  from public, anon, authenticated;

create function public.people_list_student_siblings(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.profile.read') then
    raise exception 'Missing people.student.profile.read' using errcode = '42501';
  end if;
  return public.people_list_student_siblings_profile_base_0039(p_student_id);
end;
$$;

revoke all on function public.people_list_student_siblings(uuid) from public;
grant execute on function public.people_list_student_siblings(uuid) to authenticated;

alter function public.people_list_student_guardians(uuid)
  rename to people_list_student_guardians_guardian_base_0039;
revoke all on function public.people_list_student_guardians_guardian_base_0039(uuid)
  from public, anon, authenticated;

create function public.people_list_student_guardians(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.read')
     or not public.has_permission(auth.uid(), 'people.guardian.read') then
    raise exception 'Missing people.guardian.read' using errcode = '42501';
  end if;
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  return public.people_list_student_guardians_guardian_base_0039(p_student_id);
end;
$$;

revoke all on function public.people_list_student_guardians(uuid) from public;
grant execute on function public.people_list_student_guardians(uuid) to authenticated;

-- School-wide timetable and configuration are separate from assigned-stream
-- views. Draft and conflict RPCs are restricted to timetable planners.
alter function public.teaching_timetable_overview()
  rename to teaching_timetable_overview_planner_base_0039;
revoke all on function public.teaching_timetable_overview_planner_base_0039()
  from public, anon, authenticated;

create function public.teaching_timetable_overview()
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
  return public.teaching_timetable_overview_planner_base_0039();
end;
$$;

revoke all on function public.teaching_timetable_overview() from public;
grant execute on function public.teaching_timetable_overview() to authenticated;

alter function public.teaching_list_timetable_templates()
  rename to teaching_list_timetable_templates_planner_base_0039;
revoke all on function public.teaching_list_timetable_templates_planner_base_0039()
  from public, anon, authenticated;

create function public.teaching_list_timetable_templates()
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
  return public.teaching_list_timetable_templates_planner_base_0039();
end;
$$;

revoke all on function public.teaching_list_timetable_templates() from public;
grant execute on function public.teaching_list_timetable_templates() to authenticated;

alter function public.teaching_get_timetable_template(uuid)
  rename to teaching_get_timetable_template_planner_base_0039;
revoke all on function public.teaching_get_timetable_template_planner_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_get_timetable_template(p_id uuid)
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
  return public.teaching_get_timetable_template_planner_base_0039(p_id);
end;
$$;

revoke all on function public.teaching_get_timetable_template(uuid) from public;
grant execute on function public.teaching_get_timetable_template(uuid) to authenticated;

alter function public.teaching_list_timetable_rooms()
  rename to teaching_list_timetable_rooms_planner_base_0039;
revoke all on function public.teaching_list_timetable_rooms_planner_base_0039()
  from public, anon, authenticated;

create function public.teaching_list_timetable_rooms()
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
  return public.teaching_list_timetable_rooms_planner_base_0039();
end;
$$;

revoke all on function public.teaching_list_timetable_rooms() from public;
grant execute on function public.teaching_list_timetable_rooms() to authenticated;

alter function public.teaching_get_stream_timetable_draft(uuid)
  rename to teaching_get_stream_timetable_draft_planner_base_0039;
revoke all on function public.teaching_get_stream_timetable_draft_planner_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_get_stream_timetable_draft(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'teaching.timetable.amend')
     and not public.has_permission(auth.uid(), 'teaching.timetable.read_all') then
    raise exception 'Missing timetable planner permission' using errcode = '42501';
  end if;
  return public.teaching_get_stream_timetable_draft_planner_base_0039(p_stream_id);
end;
$$;

revoke all on function public.teaching_get_stream_timetable_draft(uuid) from public;
grant execute on function public.teaching_get_stream_timetable_draft(uuid) to authenticated;

alter function public.teaching_detect_timetable_conflicts(uuid)
  rename to teaching_detect_timetable_conflicts_planner_base_0039;
revoke all on function public.teaching_detect_timetable_conflicts_planner_base_0039(uuid)
  from public, anon, authenticated;

create function public.teaching_detect_timetable_conflicts(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'teaching.timetable.amend')
     and not public.has_permission(auth.uid(), 'teaching.timetable.generate')
     and not public.has_permission(auth.uid(), 'teaching.timetable.read_all') then
    raise exception 'Missing timetable planner permission' using errcode = '42501';
  end if;
  return public.teaching_detect_timetable_conflicts_planner_base_0039(p_stream_id);
end;
$$;

revoke all on function public.teaching_detect_timetable_conflicts(uuid) from public;
grant execute on function public.teaching_detect_timetable_conflicts(uuid) to authenticated;

alter function public.teaching_teacher_busy_cells(uuid, uuid)
  rename to teaching_teacher_busy_cells_planner_base_0039;
revoke all on function public.teaching_teacher_busy_cells_planner_base_0039(uuid, uuid)
  from public, anon, authenticated;

create function public.teaching_teacher_busy_cells(
  p_teacher_id uuid,
  p_exclude_stream_id uuid default null
)
returns table (day_of_week smallint, period_index smallint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'teaching.timetable.read_all')
     and not public.has_permission(auth.uid(), 'teaching.timetable.generate')
     and not public.has_permission(auth.uid(), 'teaching.timetable.amend') then
    raise exception 'Missing timetable planner permission' using errcode = '42501';
  end if;
  return query
  select busy.day_of_week, busy.period_index
  from public.teaching_teacher_busy_cells_planner_base_0039(p_teacher_id, p_exclude_stream_id) busy;
end;
$$;

revoke all on function public.teaching_teacher_busy_cells(uuid, uuid) from public;
grant execute on function public.teaching_teacher_busy_cells(uuid, uuid) to authenticated;

alter function public.teaching_room_busy_cells(uuid, uuid)
  rename to teaching_room_busy_cells_planner_base_0039;
revoke all on function public.teaching_room_busy_cells_planner_base_0039(uuid, uuid)
  from public, anon, authenticated;

create function public.teaching_room_busy_cells(
  p_room_id uuid,
  p_exclude_stream_id uuid default null
)
returns table (day_of_week smallint, period_index smallint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'teaching.timetable.read_all')
     and not public.has_permission(auth.uid(), 'teaching.timetable.generate')
     and not public.has_permission(auth.uid(), 'teaching.timetable.amend') then
    raise exception 'Missing timetable planner permission' using errcode = '42501';
  end if;
  return query
  select busy.day_of_week, busy.period_index
  from public.teaching_room_busy_cells_planner_base_0039(p_room_id, p_exclude_stream_id) busy;
end;
$$;

revoke all on function public.teaching_room_busy_cells(uuid, uuid) from public;
grant execute on function public.teaching_room_busy_cells(uuid, uuid) to authenticated;

alter function public.teaching_get_stream_timetable(uuid, date)
  rename to teaching_get_stream_timetable_role_base_0039;
revoke all on function public.teaching_get_stream_timetable_role_base_0039(uuid, date)
  from public, anon, authenticated;

create function public.teaching_get_stream_timetable(
  p_stream_id uuid,
  p_as_of_date date default current_date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_class_stream_ids uuid[];
  v_subject_stream_ids uuid[];
  v_result jsonb;
  v_slots jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  v_result := public.teaching_get_stream_timetable_role_base_0039(p_stream_id, p_as_of_date);
  v_scope := public.identity_get_my_scope();
  select coalesce(array_agg(value::uuid), '{}')
  into v_class_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'class_teacher_stream_ids', '[]'::jsonb));
  select coalesce(array_agg(value::uuid), '{}')
  into v_subject_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'subject_teacher_stream_ids', '[]'::jsonb));

  if public.has_permission(v_actor, 'teaching.timetable.read_all')
     or p_stream_id = any(v_class_stream_ids)
     or not (p_stream_id = any(v_subject_stream_ids)) then
    return v_result;
  end if;

  select coalesce(jsonb_agg(entry.slot order by entry.ordinality), '[]'::jsonb)
  into v_slots
  from jsonb_array_elements(coalesce(v_result->'slots', '[]'::jsonb))
    with ordinality as entry(slot, ordinality)
  where (entry.slot->>'teacher_profile_id')::uuid = v_actor
     or (entry.slot->'substitute'->>'profile_id')::uuid = v_actor;

  return jsonb_set(v_result, '{slots}', v_slots, true);
end;
$$;

revoke all on function public.teaching_get_stream_timetable(uuid, date) from public;
grant execute on function public.teaching_get_stream_timetable(uuid, date) to authenticated;

