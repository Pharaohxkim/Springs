-- Connect student and guardian records to accepted Identity accounts used by
-- their role-specific timetable and self-service views.

insert into public.permissions (code, domain, scope_kind, description)
values (
  'people.guardian.account_link',
  'people',
  'global',
  'Link an Identity account to a guardian record'
), (
  'people.student.account_link',
  'people',
  'global',
  'Link an Identity account to a student record'
)
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join (values
  ('people.guardian.account_link'),
  ('people.student.account_link')
) as p(code)
where r.school_id = public.ssa_school_id()
  and r.code = 'principal'
on conflict do nothing;

create or replace function public.people_get_guardian(p_guardian_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out jsonb;
  v_profile_id uuid;
  v_account_name text;
  v_account_email text;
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

  select g.profile_id, ip.full_name, u.email
  into v_profile_id, v_account_name, v_account_email
  from public.guardians g
  left join public.identity_profiles ip on ip.id = g.profile_id
  left join auth.users u on u.id = g.profile_id
  where g.id = p_guardian_id
    and g.school_id = public.ssa_school_id()
    and g.deleted_at is null;

  return v_out || jsonb_build_object(
    'profile_id', case
      when public.has_permission(v_actor, 'people.guardian.account_link') then v_profile_id
      else null
    end,
    'account_full_name', case
      when public.has_permission(v_actor, 'people.guardian.account_link') then v_account_name
      else null
    end,
    'account_email', case
      when public.has_permission(v_actor, 'people.guardian.account_link') then v_account_email
      else null
    end
  );
end;
$$;

revoke all on function public.people_get_guardian(uuid) from public;
grant execute on function public.people_get_guardian(uuid) to authenticated;

create or replace function public.people_list_guardian_account_candidates(
  p_guardian_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
begin
  if not public.has_permission(v_actor, 'people.guardian.account_link') then
    raise exception 'Missing people.guardian.account_link' using errcode = '42501';
  end if;

  select lower(trim(g.email))
  into v_email
  from public.guardians g
  where g.id = p_guardian_id
    and g.school_id = public.ssa_school_id()
    and g.deleted_at is null
    and g.profile_id is null;

  if not found then
    raise exception 'Guardian not found' using errcode = '02000';
  end if;
  if v_email is null or v_email = '' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profile_id', candidate.id,
      'full_name', coalesce(ip.full_name, candidate.email),
      'email', candidate.email
    ) order by coalesce(ip.full_name, candidate.email))
    from auth.users candidate
    left join public.identity_profiles ip on ip.id = candidate.id
    where lower(candidate.email) = v_email
      and ip.disabled_at is null
      and exists (
        select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = candidate.id
          and ur.revoked_at is null
          and r.school_id = public.ssa_school_id()
          and r.code = 'guardian'
      )
      and not exists (
        select 1 from public.guardians linked
        where linked.profile_id = candidate.id
          and linked.deleted_at is null
          and linked.id <> p_guardian_id
      )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_guardian_account_candidates(uuid) from public;
grant execute on function public.people_list_guardian_account_candidates(uuid) to authenticated;

create or replace function public.people_set_guardian_account(
  p_guardian_id uuid,
  p_profile_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_guardian public.guardians%rowtype;
  v_old_profile_id uuid;
  v_account_email text;
begin
  if not public.has_permission(v_actor, 'people.guardian.account_link') then
    raise exception 'Missing people.guardian.account_link' using errcode = '42501';
  end if;

  select *
  into v_guardian
  from public.guardians g
  where g.id = p_guardian_id
    and g.school_id = public.ssa_school_id()
    and g.deleted_at is null
  for update;

  if not found then
    raise exception 'Guardian not found' using errcode = '02000';
  end if;

  v_old_profile_id := v_guardian.profile_id;

  if p_profile_id is not null then
    select u.email
    into v_account_email
    from auth.users u
    join public.identity_profiles ip on ip.id = u.id
    where u.id = p_profile_id and ip.disabled_at is null;

    if not found then
      raise exception 'Active Identity account not found' using errcode = '02000';
    end if;
    if v_guardian.email is null
      or lower(trim(v_guardian.email)) <> lower(trim(v_account_email)) then
      raise exception 'Account email must match the guardian contact email' using errcode = '22023';
    end if;
    if not exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p_profile_id
        and ur.revoked_at is null
        and r.school_id = public.ssa_school_id()
        and r.code = 'guardian'
    ) then
      raise exception 'The account must have an active Guardian role' using errcode = '22023';
    end if;
    if exists (
      select 1
      from public.guardians other_guardian
      where other_guardian.profile_id = p_profile_id
        and other_guardian.school_id = public.ssa_school_id()
        and other_guardian.deleted_at is null
        and other_guardian.id <> p_guardian_id
    ) then
      raise exception 'Identity account is already linked to another guardian' using errcode = '23505';
    end if;
  end if;

  if v_old_profile_id is not distinct from p_profile_id then
    return;
  end if;

  update public.guardians
  set profile_id = p_profile_id
  where id = p_guardian_id;

  perform public.fn_permission_audit(
    case when p_profile_id is null
      then 'people.guardian.account_unlinked'
      else 'people.guardian.account_linked'
    end,
    v_actor,
    p_profile_id,
    'guardian:' || p_guardian_id::text,
    jsonb_build_object('old_profile_id', v_old_profile_id, 'new_profile_id', p_profile_id)
  );

  perform pg_notify(
    'people_guardian_events',
    jsonb_build_object(
      'kind', case when p_profile_id is null
        then 'guardian.account_unlinked'
        else 'guardian.account_linked'
      end,
      'guardian_id', p_guardian_id
    )::text
  );
end;
$$;

revoke all on function public.people_set_guardian_account(uuid, uuid) from public;
grant execute on function public.people_set_guardian_account(uuid, uuid) to authenticated;

create or replace function public.people_get_student(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out jsonb;
  v_profile_id uuid;
  v_account_name text;
  v_account_email text;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;
  if not public.identity_can_access_student(p_student_id) then
    raise exception 'Student not found' using errcode = '02000';
  end if;

  v_out := public.people_get_student_unscoped_0022(p_student_id);

  select st.profile_id, ip.full_name, u.email
  into v_profile_id, v_account_name, v_account_email
  from public.students st
  left join public.identity_profiles ip on ip.id = st.profile_id
  left join auth.users u on u.id = st.profile_id
  where st.id = p_student_id
    and st.school_id = public.ssa_school_id();

  return v_out || jsonb_build_object(
    'profile_id', case
      when public.has_permission(v_actor, 'people.student.account_link') then v_profile_id
      else null
    end,
    'account_full_name', case
      when public.has_permission(v_actor, 'people.student.account_link') then v_account_name
      else null
    end,
    'account_email', case
      when public.has_permission(v_actor, 'people.student.account_link') then v_account_email
      else null
    end
  );
end;
$$;

revoke all on function public.people_get_student(uuid) from public;
grant execute on function public.people_get_student(uuid) to authenticated;

create or replace function public.people_list_student_account_candidates(
  p_student_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
begin
  if not public.has_permission(v_actor, 'people.student.account_link') then
    raise exception 'Missing people.student.account_link' using errcode = '42501';
  end if;

  select lower(trim(st.email))
  into v_email
  from public.students st
  where st.id = p_student_id
    and st.school_id = public.ssa_school_id()
    and st.status in ('active', 'suspended')
    and st.profile_id is null;

  if not found then
    raise exception 'Active student record not found' using errcode = '02000';
  end if;
  if v_email is null or v_email = '' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profile_id', candidate.id,
      'full_name', coalesce(ip.full_name, candidate.email),
      'email', candidate.email
    ) order by coalesce(ip.full_name, candidate.email))
    from auth.users candidate
    join public.identity_profiles ip on ip.id = candidate.id
    where lower(candidate.email) = v_email
      and ip.disabled_at is null
      and exists (
        select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = candidate.id
          and ur.revoked_at is null
          and r.school_id = public.ssa_school_id()
          and r.code = 'student'
      )
      and not exists (
        select 1 from public.students linked
        where linked.profile_id = candidate.id
          and linked.school_id = public.ssa_school_id()
          and linked.id <> p_student_id
      )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_student_account_candidates(uuid) from public;
grant execute on function public.people_list_student_account_candidates(uuid) to authenticated;

create or replace function public.people_set_student_account(
  p_student_id uuid,
  p_profile_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_student public.students%rowtype;
  v_old_profile_id uuid;
  v_account_email text;
begin
  if not public.has_permission(v_actor, 'people.student.account_link') then
    raise exception 'Missing people.student.account_link' using errcode = '42501';
  end if;

  select *
  into v_student
  from public.students st
  where st.id = p_student_id and st.school_id = public.ssa_school_id()
  for update;

  if not found then
    raise exception 'Student not found' using errcode = '02000';
  end if;

  v_old_profile_id := v_student.profile_id;

  if p_profile_id is not null then
    if v_student.status not in ('active', 'suspended') then
      raise exception 'Only current students can be linked to a student account' using errcode = '22023';
    end if;

    select u.email
    into v_account_email
    from auth.users u
    join public.identity_profiles ip on ip.id = u.id
    where u.id = p_profile_id and ip.disabled_at is null;

    if not found then
      raise exception 'Active Identity account not found' using errcode = '02000';
    end if;
    if v_student.email is null
      or lower(trim(v_student.email)) <> lower(trim(v_account_email)) then
      raise exception 'Account email must match the student contact email' using errcode = '22023';
    end if;
    if not exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p_profile_id
        and ur.revoked_at is null
        and r.school_id = public.ssa_school_id()
        and r.code = 'student'
    ) then
      raise exception 'The account must have an active Student role' using errcode = '22023';
    end if;
    if exists (
      select 1
      from public.students other_student
      where other_student.profile_id = p_profile_id
        and other_student.school_id = public.ssa_school_id()
        and other_student.id <> p_student_id
    ) then
      raise exception 'Identity account is already linked to another student' using errcode = '23505';
    end if;
  end if;

  if v_old_profile_id is not distinct from p_profile_id then
    return;
  end if;

  update public.students
  set profile_id = p_profile_id
  where id = p_student_id;

  perform public.fn_permission_audit(
    case when p_profile_id is null
      then 'people.student.account_unlinked'
      else 'people.student.account_linked'
    end,
    v_actor,
    p_profile_id,
    'student:' || p_student_id::text,
    jsonb_build_object('old_profile_id', v_old_profile_id, 'new_profile_id', p_profile_id)
  );

  perform pg_notify(
    'people_student_events',
    jsonb_build_object(
      'kind', case when p_profile_id is null
        then 'student.account_unlinked'
        else 'student.account_linked'
      end,
      'student_id', p_student_id
    )::text
  );
end;
$$;

revoke all on function public.people_set_student_account(uuid, uuid) from public;
grant execute on function public.people_set_student_account(uuid, uuid) to authenticated;
