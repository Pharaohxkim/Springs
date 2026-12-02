-- 0022_role_scope_enforcement.sql
-- Apply role scope to detail RPCs and direct reads, and remove default
-- user-directory access from non-administrator roles.

delete from public.role_permissions rp
using public.roles r
where rp.role_id = r.id
  and r.school_id = public.ssa_school_id()
  and r.code in ('class_teacher', 'subject_teacher', 'staff')
  and rp.permission_code = 'identity.user.read';

insert into public.role_permissions (role_id, permission_code)
select r.id, 'people.student.read'
from public.roles r
where r.school_id = public.ssa_school_id()
  and r.code = 'student'
on conflict do nothing;

create or replace function public.identity_can_access_student(p_student_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_is_scoped boolean;
  v_stream_ids uuid[];
  v_student_ids uuid[];
begin
  if v_actor is null or p_student_id is null then
    return false;
  end if;

  if exists (
    select 1 from public.students s
    where s.id = p_student_id and s.profile_id = v_actor
  ) then
    return true;
  end if;

  if not public.has_permission(v_actor, 'people.student.read') then
    return false;
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);
  if not v_is_scoped then
    return true;
  end if;

  select coalesce(array_agg(value::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb));

  select coalesce(array_agg(value::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb));

  return exists (
    select 1
    from public.students s
    where s.id = p_student_id
      and (
        s.id = any(v_student_ids)
        or s.current_stream_id = any(v_stream_ids)
        or exists (
          select 1
          from public.student_stream_history h
          where h.student_id = s.id
            and h.stream_id = any(v_stream_ids)
        )
      )
  );
end;
$$;

revoke all on function public.identity_can_access_student(uuid) from public;
grant execute on function public.identity_can_access_student(uuid) to authenticated;

create or replace function public.identity_can_access_guardian(p_guardian_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_is_scoped boolean;
  v_stream_ids uuid[];
  v_student_ids uuid[];
begin
  if v_actor is null or p_guardian_id is null then
    return false;
  end if;

  if exists (
    select 1 from public.guardians g
    where g.id = p_guardian_id
      and g.profile_id = v_actor
      and g.deleted_at is null
  ) then
    return true;
  end if;

  if not public.has_permission(v_actor, 'people.guardian.read') then
    return false;
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);
  if not v_is_scoped then
    return true;
  end if;

  select coalesce(array_agg(value::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb));

  select coalesce(array_agg(value::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb));

  return exists (
    select 1
    from public.student_guardians sg
    join public.students s on s.id = sg.student_id
    join public.guardians g on g.id = sg.guardian_id
    where sg.guardian_id = p_guardian_id
      and g.deleted_at is null
      and (
        s.id = any(v_student_ids)
        or s.current_stream_id = any(v_stream_ids)
        or exists (
          select 1
          from public.student_stream_history h
          where h.student_id = s.id
            and h.stream_id = any(v_stream_ids)
        )
      )
  );
end;
$$;

revoke all on function public.identity_can_access_guardian(uuid) from public;
grant execute on function public.identity_can_access_guardian(uuid) to authenticated;

create or replace function public.identity_can_access_stream(p_stream_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_scope jsonb;
  v_is_scoped boolean;
  v_stream_ids uuid[];
  v_student_ids uuid[];
begin
  if auth.uid() is null or p_stream_id is null
     or not public.has_permission(auth.uid(), 'academic.stream.read') then
    return false;
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_scoped := coalesce((v_scope->>'is_scoped')::boolean, false);
  if not v_is_scoped then
    return true;
  end if;

  select coalesce(array_agg(value::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb));

  if p_stream_id = any(v_stream_ids) then
    return true;
  end if;

  select coalesce(array_agg(value::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb));

  return exists (
    select 1
    from public.students s
    where s.id = any(v_student_ids)
      and s.current_stream_id = p_stream_id
  );
end;
$$;

revoke all on function public.identity_can_access_stream(uuid) from public;
grant execute on function public.identity_can_access_stream(uuid) to authenticated;

drop policy if exists students_read on public.students;
create policy students_read on public.students
  for select using (public.identity_can_access_student(id));

drop policy if exists ssh_read on public.student_stream_history;
create policy ssh_read on public.student_stream_history
  for select using (public.identity_can_access_student(student_id));

drop policy if exists guardians_read on public.guardians;
create policy guardians_read on public.guardians
  for select using (
    deleted_at is null
    and public.identity_can_access_guardian(id)
  );

drop policy if exists student_guardians_read on public.student_guardians;
create policy student_guardians_read on public.student_guardians
  for select using (public.identity_can_access_student(student_id));

drop policy if exists staff_read on public.staff_records;
create policy staff_read on public.staff_records
  for select using (
    profile_id = (select auth.uid())
    or coalesce(
      (public.identity_get_my_scope()->>'is_admin')::boolean,
      false
    )
  );

drop policy if exists academic_streams_read on public.academic_streams;
create policy academic_streams_read on public.academic_streams
  for select using (public.identity_can_access_stream(id));

drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects
  for select using (
    bucket_id = 'suzzie-springs-photos'
    and exists (
      select 1
      from public.students s
      where s.id::text = split_part(storage.objects.name, '/', 1)
        and s.id::text || '.jpg' = split_part(storage.objects.name, '/', 2)
        and public.identity_can_access_student(s.id)
    )
  );

drop policy if exists photos_write on storage.objects;
create policy photos_write on storage.objects
  for insert with check (
    bucket_id = 'suzzie-springs-photos'
    and public.has_permission(auth.uid(), 'people.student.update')
    and exists (
      select 1
      from public.students s
      where s.id::text = split_part(storage.objects.name, '/', 1)
        and s.id::text || '.jpg' = split_part(storage.objects.name, '/', 2)
        and public.identity_can_access_student(s.id)
    )
  );

drop policy if exists photos_update on storage.objects;
create policy photos_update on storage.objects
  for update
  using (
    bucket_id = 'suzzie-springs-photos'
    and public.has_permission(auth.uid(), 'people.student.update')
    and exists (
      select 1
      from public.students s
      where s.id::text = split_part(storage.objects.name, '/', 1)
        and s.id::text || '.jpg' = split_part(storage.objects.name, '/', 2)
        and public.identity_can_access_student(s.id)
    )
  )
  with check (
    bucket_id = 'suzzie-springs-photos'
    and public.has_permission(auth.uid(), 'people.student.update')
    and exists (
      select 1
      from public.students s
      where s.id::text = split_part(storage.objects.name, '/', 1)
        and s.id::text || '.jpg' = split_part(storage.objects.name, '/', 2)
        and public.identity_can_access_student(s.id)
    )
  );

drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects
  for delete using (
    bucket_id = 'suzzie-springs-photos'
    and public.has_permission(auth.uid(), 'people.student.update')
    and exists (
      select 1
      from public.students s
      where s.id::text = split_part(storage.objects.name, '/', 1)
        and s.id::text || '.jpg' = split_part(storage.objects.name, '/', 2)
        and public.identity_can_access_student(s.id)
    )
  );

alter function public.identity_get_user(uuid)
  rename to identity_get_user_unscoped_0022;
revoke all on function public.identity_get_user_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.identity_get_user(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out jsonb;
begin
  if not public.has_permission(auth.uid(), 'identity.user.read') then
    raise exception 'Missing identity.user.read' using errcode = '42501';
  end if;

  v_out := public.identity_get_user_unscoped_0022(p_user_id);

  if not public.has_permission(auth.uid(), 'identity.role.read') then
    v_out := v_out || jsonb_build_object('roles', '[]'::jsonb);
  end if;
  if not public.has_permission(auth.uid(), 'identity.permission.read') then
    v_out := v_out || jsonb_build_object(
      'permission_grants', '[]'::jsonb,
      'permission_revokes', '[]'::jsonb
    );
  end if;

  return v_out;
end;
$$;

revoke all on function public.identity_get_user(uuid) from public;
grant execute on function public.identity_get_user(uuid) to authenticated;

alter function public.identity_list_users(text, text, text, integer, integer)
  rename to identity_list_users_unscoped_0022;
revoke all on function public.identity_list_users_unscoped_0022(text, text, text, integer, integer)
  from public, anon, authenticated;

create function public.identity_list_users(
  p_search text,
  p_role_code text,
  p_status text,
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
  v_out jsonb;
begin
  if not public.has_permission(auth.uid(), 'identity.user.read') then
    raise exception 'Missing identity.user.read' using errcode = '42501';
  end if;

  if not public.has_permission(auth.uid(), 'identity.role.read') then
    v_out := public.identity_list_users_unscoped_0022(
      p_search, null, p_status, p_limit, p_offset
    );
    v_out := v_out || jsonb_build_object(
      'items',
      coalesce((
        select jsonb_agg(
          item || jsonb_build_object('roles', '[]'::jsonb)
          order by ord
        )
        from jsonb_array_elements(v_out->'items')
          with ordinality as listed_user(item, ord)
      ), '[]'::jsonb)
    );
  else
    v_out := public.identity_list_users_unscoped_0022(
      p_search, p_role_code, p_status, p_limit, p_offset
    );
  end if;
  return v_out;
end;
$$;

revoke all on function public.identity_list_users(text, text, text, integer, integer)
  from public;
grant execute on function public.identity_list_users(text, text, text, integer, integer)
  to authenticated;

alter function public.people_get_student(uuid)
  rename to people_get_student_unscoped_0022;
revoke all on function public.people_get_student_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_get_student(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  return public.people_get_student_unscoped_0022(p_student_id);
end;
$$;

revoke all on function public.people_get_student(uuid) from public;
grant execute on function public.people_get_student(uuid) to authenticated;

alter function public.people_get_student_history(uuid)
  rename to people_get_student_history_unscoped_0022;
revoke all on function public.people_get_student_history_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_get_student_history(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  return public.people_get_student_history_unscoped_0022(p_student_id);
end;
$$;

revoke all on function public.people_get_student_history(uuid) from public;
grant execute on function public.people_get_student_history(uuid) to authenticated;

alter function public.people_get_student_current_stream(uuid)
  rename to people_get_student_current_stream_unscoped_0022;
revoke all on function public.people_get_student_current_stream_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_get_student_current_stream(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  return public.people_get_student_current_stream_unscoped_0022(p_student_id);
end;
$$;

revoke all on function public.people_get_student_current_stream(uuid) from public;
grant execute on function public.people_get_student_current_stream(uuid) to authenticated;

alter function public.people_list_student_guardians(uuid)
  rename to people_list_student_guardians_unscoped_0022;
revoke all on function public.people_list_student_guardians_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_list_student_guardians(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  return public.people_list_student_guardians_unscoped_0022(p_student_id);
end;
$$;

revoke all on function public.people_list_student_guardians(uuid) from public;
grant execute on function public.people_list_student_guardians(uuid) to authenticated;

alter function public.people_list_student_siblings(uuid)
  rename to people_list_student_siblings_unscoped_0022;
revoke all on function public.people_list_student_siblings_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_list_student_siblings(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_all jsonb;
begin
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;

  v_all := public.people_list_student_siblings_unscoped_0022(p_student_id);
  return coalesce((
    select jsonb_agg(item order by ord)
    from jsonb_array_elements(v_all) with ordinality as sibling(item, ord)
    where public.identity_can_access_student((item->>'student_id')::uuid)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_student_siblings(uuid) from public;
grant execute on function public.people_list_student_siblings(uuid) to authenticated;

alter function public.people_set_student_photo(uuid, text)
  rename to people_set_student_photo_unscoped_0022;
revoke all on function public.people_set_student_photo_unscoped_0022(uuid, text)
  from public, anon, authenticated;

create function public.people_set_student_photo(p_student_id uuid, p_photo_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  perform public.people_set_student_photo_unscoped_0022(p_student_id, p_photo_path);
  return;
end;
$$;

revoke all on function public.people_set_student_photo(uuid, text) from public;
grant execute on function public.people_set_student_photo(uuid, text) to authenticated;

alter function public.people_get_guardian(uuid)
  rename to people_get_guardian_unscoped_0022;
revoke all on function public.people_get_guardian_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_get_guardian(p_guardian_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out jsonb;
begin
  if not public.identity_can_access_guardian(p_guardian_id) then
    raise exception 'Guardian not found' using errcode = '02000';
  end if;

  v_out := public.people_get_guardian_unscoped_0022(p_guardian_id);
  v_out := v_out || jsonb_build_object(
    'linked_students',
    coalesce((
      select jsonb_agg(item order by ord)
      from jsonb_array_elements(v_out->'linked_students')
        with ordinality as linked(item, ord)
      where public.identity_can_access_student((item->>'student_id')::uuid)
    ), '[]'::jsonb)
  );
  return v_out;
end;
$$;

revoke all on function public.people_get_guardian(uuid) from public;
grant execute on function public.people_get_guardian(uuid) to authenticated;

alter function public.people_list_guardians(text, boolean, integer, integer)
  rename to people_list_guardians_unscoped_0022;
revoke all on function public.people_list_guardians_unscoped_0022(text, boolean, integer, integer)
  from public, anon, authenticated;

create function public.people_list_guardians(
  p_search text default null,
  p_has_students boolean default null,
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
  v_out jsonb;
begin
  v_out := public.people_list_guardians_unscoped_0022(
    p_search, p_has_students, p_limit, p_offset
  );

  return v_out || jsonb_build_object(
    'items',
    coalesce((
      select jsonb_agg(
        item || jsonb_build_object(
          'linked_students_count',
          (select count(*)::int
           from public.student_guardians sg
           where sg.guardian_id = (item->>'id')::uuid
             and public.identity_can_access_student(sg.student_id))
        )
        order by ord
      )
      from jsonb_array_elements(v_out->'items')
        with ordinality as guardian(item, ord)
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.people_list_guardians(text, boolean, integer, integer)
  from public;
grant execute on function public.people_list_guardians(text, boolean, integer, integer)
  to authenticated;

alter function public.people_search_guardians(text, integer)
  rename to people_search_guardians_unscoped_0022;
revoke all on function public.people_search_guardians_unscoped_0022(text, integer)
  from public, anon, authenticated;

create function public.people_search_guardians(p_query text, p_limit integer default 10)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out jsonb;
begin
  v_out := public.people_search_guardians_unscoped_0022(p_query, p_limit);

  return coalesce((
    select jsonb_agg(
      item || jsonb_build_object(
        'linked_students_count',
        (select count(*)::int
         from public.student_guardians sg
         where sg.guardian_id = (item->>'id')::uuid
           and public.identity_can_access_student(sg.student_id))
      )
      order by ord
    )
    from jsonb_array_elements(v_out) with ordinality as guardian(item, ord)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_search_guardians(text, integer) from public;
grant execute on function public.people_search_guardians(text, integer) to authenticated;

alter function public.academic_list_streams(uuid, uuid, boolean)
  rename to academic_list_streams_unscoped_0022;
revoke all on function public.academic_list_streams_unscoped_0022(uuid, uuid, boolean)
  from public, anon, authenticated;

create function public.academic_list_streams(
  p_year_id uuid default null,
  p_grade_id uuid default null,
  p_active boolean default true
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_all jsonb;
begin
  v_all := public.academic_list_streams_unscoped_0022(p_year_id, p_grade_id, p_active);
  return coalesce((
    select jsonb_agg(item order by ord)
    from jsonb_array_elements(v_all) with ordinality as stream(item, ord)
    where public.identity_can_access_stream((item->>'id')::uuid)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_list_streams(uuid, uuid, boolean) from public;
grant execute on function public.academic_list_streams(uuid, uuid, boolean) to authenticated;

alter function public.academic_get_stream(uuid)
  rename to academic_get_stream_unscoped_0022;
revoke all on function public.academic_get_stream_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.academic_get_stream(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.identity_can_access_stream(p_stream_id) then
    raise exception 'Stream not found' using errcode = '02000';
  end if;
  return public.academic_get_stream_unscoped_0022(p_stream_id);
end;
$$;

revoke all on function public.academic_get_stream(uuid) from public;
grant execute on function public.academic_get_stream(uuid) to authenticated;

create or replace function public.people_list_staff(
  p_search text default null,
  p_department text default null,
  p_active boolean default true,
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
  v_is_admin boolean;
  v_is_staff_role boolean;
  v_total integer;
  v_items jsonb;
begin
  if not public.has_permission(v_actor, 'people.staff.read') then
    raise exception 'Missing people.staff.read' using errcode = '42501';
  end if;

  v_is_admin := coalesce(
    (public.identity_get_my_scope()->>'is_admin')::boolean,
    false
  );
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.code = 'staff'
  ) into v_is_staff_role;

  with base as (
    select
      s.id,
      case when v_is_admin or s.profile_id = v_actor
        then s.employee_number else null end as employee_number,
      s.full_name,
      s.position,
      s.department,
      s.employment_type,
      s.date_hired,
      s.date_exited,
      s.is_active,
      case when v_is_admin or s.profile_id = v_actor
        then s.phone else null end as phone,
      case when v_is_admin or s.profile_id = v_actor
        then s.email else null end as email,
      case when v_is_admin or s.profile_id = v_actor
        then s.profile_id else null end as profile_id,
      case when public.has_permission(v_actor, 'identity.role.read') then
        (select count(*) from public.user_roles ur
          where ur.user_id = s.profile_id and ur.revoked_at is null)::int
      else null end as active_role_count
    from public.staff_records s
    where s.school_id = public.ssa_school_id()
      and (p_search is null or p_search = ''
        or s.full_name ilike '%' || p_search || '%'
        or s.employee_number ilike '%' || p_search || '%'
        or coalesce(s.position, '') ilike '%' || p_search || '%')
      and (p_department is null or p_department = '' or s.department = p_department)
      and (p_active is null or s.is_active = p_active)
      and (v_is_admin or not v_is_staff_role or s.profile_id = v_actor)
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.full_name), '[]'::jsonb)
  into v_total, v_items
  from base b;

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_items)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.people_list_staff(text, text, boolean, integer, integer)
  from public;
grant execute on function public.people_list_staff(text, text, boolean, integer, integer)
  to authenticated;

alter function public.people_list_staff_departments()
  rename to people_list_staff_departments_unscoped_0022;
revoke all on function public.people_list_staff_departments_unscoped_0022()
  from public, anon, authenticated;

create function public.people_list_staff_departments()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_is_staff_role boolean;
begin
  if not public.has_permission(v_actor, 'people.staff.read') then
    raise exception 'Missing people.staff.read' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.code = 'staff'
  ) into v_is_staff_role;

  if v_is_staff_role and not coalesce(
    (public.identity_get_my_scope()->>'is_admin')::boolean,
    false
  ) then
    return coalesce((
      select jsonb_agg(distinct department order by department)
      from public.staff_records
      where profile_id = v_actor and department is not null
    ), '[]'::jsonb);
  end if;

  return public.people_list_staff_departments_unscoped_0022();
end;
$$;

revoke all on function public.people_list_staff_departments() from public;
grant execute on function public.people_list_staff_departments() to authenticated;

alter function public.people_get_staff(uuid)
  rename to people_get_staff_unscoped_0022;
revoke all on function public.people_get_staff_unscoped_0022(uuid)
  from public, anon, authenticated;

create function public.people_get_staff(p_staff_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_is_admin boolean;
  v_is_staff_role boolean;
  v_is_self boolean;
  v_out jsonb;
begin
  if not exists (
    select 1
    from public.staff_records s
    where s.id = p_staff_id
      and s.school_id = public.ssa_school_id()
  ) then
    raise exception 'Staff record not found' using errcode = '02000';
  end if;

  if not public.has_permission(v_actor, 'people.staff.read')
     and not exists (
       select 1 from public.staff_records s
       where s.id = p_staff_id and s.profile_id = v_actor
     ) then
    raise exception 'Missing people.staff.read' using errcode = '42501';
  end if;

  v_is_admin := coalesce(
    (public.identity_get_my_scope()->>'is_admin')::boolean,
    false
  );
  select exists (
    select 1 from public.staff_records s
    where s.id = p_staff_id and s.profile_id = v_actor
  ) into v_is_self;
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and ur.revoked_at is null
      and r.code = 'staff'
  ) into v_is_staff_role;

  if v_is_staff_role and not v_is_admin and not v_is_self then
    raise exception 'Staff record not found' using errcode = '02000';
  end if;

  v_out := public.people_get_staff_unscoped_0022(p_staff_id);
  if not v_is_admin and not v_is_self then
    v_out := v_out || jsonb_build_object(
      'employee_number', null,
      'tsc_number', null,
      'national_id', null,
      'kra_pin', null,
      'nssf_number', null,
      'nhif_number', null,
      'date_of_birth', null,
      'gender', null,
      'phone', null,
      'email', null,
      'emergency_contact_name', null,
      'emergency_contact_phone', null,
      'qualifications', null,
      'notes', null,
      'profile_id', null,
      'active_roles', case
        when public.has_permission(v_actor, 'identity.role.read')
          then v_out->'active_roles'
        else '[]'::jsonb
      end
    );
  end if;

  return v_out;
end;
$$;

revoke all on function public.people_get_staff(uuid) from public;
grant execute on function public.people_get_staff(uuid) to authenticated;
