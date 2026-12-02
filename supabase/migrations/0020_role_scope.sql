-- 0020_role_scope.sql — Phase N: caller data scope + effective permissions
-- Foundation addition. Two RPCs.
--
-- identity_get_my_scope()
--   Single JSONB payload describing what the caller can see. Every list
--   RPC across every domain reads this to decide which rows to return.
--   Scoped roles with no assignments receive empty lists, not global results.
--   Safe to call before Domain 3 — subject_ids is [] until teaching_allocations
--   exists. When Domain 3 lands, this RPC fills it in without a code change.
--
-- identity_get_user_effective_permissions(p_user_id)
--   Computed effective permission set with origin info. Used by Domain 0's
--   admin UI to show a user's full access picture. Read-only.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.user_roles') is null then
    raise exception 'Foundation missing: user_roles';
  end if;
  if to_regclass('public.identity_profiles') is null then
    raise exception 'Domain 0 missing: identity_profiles';
  end if;
end $$;

-- =============================================================================
-- 1. identity_get_my_scope()
-- =============================================================================

create or replace function public.identity_get_my_scope()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor           uuid := auth.uid();
  v_is_admin        boolean := false;
  v_stream_ids      uuid[]  := '{}';
  v_allocated_stream_ids uuid[] := '{}';
  v_student_ids     uuid[]  := '{}';
  v_subject_ids     uuid[]  := '{}';
  v_staff_record_id uuid;
  v_role_labels     text[]  := '{}';
  v_display_name    text;
  v_is_scoped       boolean := false;
  v_is_self_role    boolean := false;
  v_is_self_only    boolean := false;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  -- is_admin: identity.user.read AND a super_admin/principal/deputy role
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
    into v_stream_ids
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

  -- Subject teacher streams + subject_ids. Silent until Domain 3 ships.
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
    $q$ into v_allocated_stream_ids using v_actor;

    select coalesce(array_agg(distinct stream_id order by stream_id), '{}'::uuid[])
    into v_stream_ids
    from unnest(v_stream_ids || v_allocated_stream_ids) as assigned(stream_id);
  end if;

  v_is_scoped := v_is_scoped and not v_is_admin;

  -- Guardians and students remain self-scoped even before records are linked.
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

-- =============================================================================
-- 2. identity_get_user_effective_permissions(p_user_id)
-- =============================================================================

create or replace function public.identity_get_user_effective_permissions(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_is_super boolean;
  v_result jsonb;
begin
  if not public.has_permission(v_actor, 'identity.permission.read') then
    raise exception 'Missing identity.permission.read' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_user_id and ur.revoked_at is null
      and r.code = 'super_admin'
  ) into v_is_super;

  with
    from_roles as (
      select distinct rp.permission_code as code, r.name as role_name
      from public.user_roles ur
      join public.role_permissions rp on rp.role_id = ur.role_id
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p_user_id and ur.revoked_at is null
    ),
    from_grants as (
      select permission_code as code
      from public.user_permission_grants
      where user_id = p_user_id and revoked_at is null
    ),
    from_revokes as (
      select permission_code as code
      from public.user_permission_revokes
      where user_id = p_user_id and lifted_at is null
    ),
    candidate as (
      select p.code as code, p.domain as domain, p.description as description
      from public.permissions p
      where
        v_is_super
        or p.code in (select code from from_roles)
        or p.code in (select code from from_grants)
    ),
    effective as (
      select c.code, c.domain, c.description
      from candidate c
      where v_is_super or c.code not in (select code from from_revokes)
    )
  select coalesce(jsonb_agg(jsonb_build_object(
    'code', e.code,
    'domain', e.domain,
    'description', e.description,
    'source_roles', coalesce((
      select jsonb_agg(distinct fr.role_name order by fr.role_name)
      from from_roles fr where fr.code = e.code
    ), '[]'::jsonb),
    'is_direct_grant', exists (select 1 from from_grants fg where fg.code = e.code),
    'is_super_bypass', v_is_super
  ) order by e.domain, e.code), '[]'::jsonb)
  into v_result
  from effective e;

  return v_result;
end;
$$;

revoke all on function public.identity_get_user_effective_permissions(uuid) from public;
grant execute on function public.identity_get_user_effective_permissions(uuid) to authenticated;