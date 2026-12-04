-- 0029_teaching_timetable_scope_contract.sql
-- Repairs the scope payload and guardian read grant introduced by 0028.

create or replace function public.identity_get_my_scope()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor               uuid := auth.uid();
  v_is_admin            boolean := false;
  v_is_scoped           boolean := false;
  v_is_self_role        boolean := false;
  v_class_stream_ids    uuid[] := '{}';
  v_subject_stream_ids  uuid[] := '{}';
  v_stream_ids          uuid[] := '{}';
  v_student_ids         uuid[] := '{}';
  v_subject_ids         uuid[] := '{}';
  v_staff_record_id     uuid;
  v_role_labels         text[] := '{}';
  v_display_name        text;
  v_is_self_only        boolean := false;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  v_is_admin :=
    public.has_permission(v_actor, 'identity.user.read')
    and exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = v_actor
        and ur.revoked_at is null
        and r.code in ('super_admin','principal','deputy')
    );

  select coalesce(array_agg(r.name order by r.name), '{}')
  into v_role_labels
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  where ur.user_id = v_actor and ur.revoked_at is null;

  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.code in ('class_teacher', 'subject_teacher', 'guardian', 'student')
  ) into v_is_scoped;

  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.code in ('guardian', 'student')
  ) into v_is_self_role;

  select full_name into v_display_name
  from public.identity_profiles where id = v_actor;

  if to_regclass('public.staff_records') is not null then
    select id into v_staff_record_id
    from public.staff_records
    where profile_id = v_actor and is_active = true;
  end if;

  if to_regclass('public.academic_streams') is not null then
    select coalesce(array_agg(s.id order by s.id), '{}')
    into v_class_stream_ids
    from public.academic_streams s
    where s.class_teacher_id = v_actor and s.is_active = true;
  end if;

  if to_regclass('public.student_guardians') is not null then
    v_student_ids := v_student_ids || coalesce((
      select array_agg(distinct sg.student_id)
      from public.student_guardians sg
      join public.guardians g on g.id = sg.guardian_id
      where g.profile_id = v_actor and g.deleted_at is null
    ), '{}'::uuid[]);
  end if;

  if to_regclass('public.students') is not null then
    v_student_ids := v_student_ids || coalesce((
      select array_agg(s.id)
      from public.students s
      where s.profile_id = v_actor
    ), '{}'::uuid[]);
  end if;

  if to_regclass('public.teaching_allocations') is not null
     and exists (
       select 1 from information_schema.columns
       where table_schema = 'public'
         and table_name = 'teaching_allocations'
         and column_name = 'teacher_profile_id'
     ) then
    execute $q$
      select coalesce(array_agg(distinct subject_id), '{}'::uuid[])
      from public.teaching_allocations
      where teacher_profile_id = $1 and is_active = true
    $q$ into v_subject_ids using v_actor;

    execute $q$
      select coalesce(array_agg(distinct stream_id), '{}'::uuid[])
      from public.teaching_allocations
      where teacher_profile_id = $1 and is_active = true
    $q$ into v_subject_stream_ids using v_actor;
  end if;

  select coalesce(array_agg(distinct id), '{}')
  into v_stream_ids
  from unnest(v_class_stream_ids || v_subject_stream_ids) id;

  v_is_scoped := v_is_scoped and not v_is_admin;
  v_is_self_only :=
    v_is_self_role
    and not v_is_admin
    and cardinality(v_stream_ids) = 0;

  return jsonb_build_object(
    'is_admin', v_is_admin,
    'is_scoped', v_is_scoped,
    'is_self_only', v_is_self_only,
    'stream_ids', to_jsonb(v_stream_ids),
    'student_ids', to_jsonb(v_student_ids),
    'subject_ids', to_jsonb(v_subject_ids),
    'staff_record_id', v_staff_record_id,
    'role_labels', to_jsonb(v_role_labels),
    'display_name', v_display_name
  );
end;
$$;

revoke all on function public.identity_get_my_scope() from public;
grant execute on function public.identity_get_my_scope() to authenticated;

create or replace function public.teaching_get_stream_timetable_history(p_stream_id uuid)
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

  if exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.code in ('guardian', 'student')
  )
  and not public.has_permission(v_actor, 'teaching.workload.read')
  and not public.has_permission(v_actor, 'teaching.workload.read_all') then
    raise exception 'Timetable history is not available for this role'
      using errcode = '42501';
  end if;

  if not public.teaching_can_view_stream_timetable(p_stream_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', tv.id,
      'version_number', tv.version_number,
      'published_at', tv.published_at,
      'published_by', tv.published_by,
      'published_by_name', ip.full_name,
      'notes', tv.notes,
      'slot_count', (
        select count(*)::int from public.timetable_slots
        where version_id = tv.id
      )
    ) order by tv.version_number desc)
    from public.timetable_versions tv
    left join public.identity_profiles ip on ip.id = tv.published_by
    where tv.stream_id = p_stream_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_get_stream_timetable_history(uuid) from public;
grant execute on function public.teaching_get_stream_timetable_history(uuid) to authenticated;

insert into public.role_permissions (role_id, permission_code)
select r.id, 'teaching.timetable.read'
from public.roles r
where r.code = 'guardian'
on conflict do nothing;
