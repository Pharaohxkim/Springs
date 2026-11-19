-- 0013_identity.sql — Domain 0: Identity & Access
-- Owner: Domain 0 freeze contract
-- Depends on: 0001–0012 (foundation). Adds no permissions to the catalog;
--             uses the seeded set from 0004.
--
-- Revised after diagnostic (2026-11-18):
--   • No public.profiles table exists in this deployment. Domain 0 now owns
--     public.identity_profiles instead of assuming a foundation table.
--   • Backfill from auth.users.raw_user_meta_data so existing users (including
--     the super-admin fixture) appear correctly without re-running the fixture.
--   • All RPC bodies and the auth trigger now reference identity_profiles.
--
-- Implements:
--   • public.identity_profiles (id → auth.users, full_name, phone, avatar_url,
--                                disabled_at, disabled_by)
--   • public.school_profile (singleton)
--   • public.invitations    (pending, one live per email)
--   • Additive column public.user_roles.sub_role
--   • 18 RPCs (all security definer, all guarded by has_permission)
-- Audit events are written to the existing public.permission_audit via
-- public.fn_permission_audit from 0003. No second audit table.

-- =============================================================================
-- 0. Foundation assumptions — fail loudly if wrong
-- =============================================================================

do $$
begin
  if to_regclass('public.permissions') is null then
    raise exception 'Phase C migration missing: public.permissions';
  end if;
  if to_regclass('public.roles') is null then
    raise exception 'Phase C migration missing: public.roles';
  end if;
  if to_regclass('public.user_roles') is null then
    raise exception 'Phase C migration missing: public.user_roles';
  end if;
  if to_regclass('public.permission_audit') is null then
    raise exception 'Phase C migration missing: public.permission_audit';
  end if;
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'has_permission'
  ) then
    raise exception 'Phase C migration missing: public.has_permission()';
  end if;
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'fn_permission_audit'
  ) then
    raise exception 'Phase C migration missing: public.fn_permission_audit()';
  end if;
end $$;

-- =============================================================================
-- 1. Additive column on foundation table
-- =============================================================================

alter table public.user_roles
  add column if not exists sub_role text;

create index if not exists user_roles_sub_role_idx
  on public.user_roles (school_id, sub_role) where revoked_at is null;

-- =============================================================================
-- 2. Tables
-- =============================================================================

-- 2.1 User profile — Domain 0 owns this. Replaces the assumed foundation
--     public.profiles table that does not exist in this deployment.
create table if not exists public.identity_profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  full_name    text,
  phone        text,
  avatar_url   text,
  disabled_at  timestamptz,
  disabled_by  uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger identity_profiles_touch
  before update on public.identity_profiles
  for each row execute function public.fn_touch_updated_at();

-- Backfill: every existing auth user gets a row. Idempotent.
insert into public.identity_profiles (id, full_name)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', u.email)
from auth.users u
on conflict (id) do nothing;

-- 2.2 School profile — singleton. May later consolidate with
--     public.foundation_school; see freeze doc.
create table if not exists public.school_profile (
  id                       smallint primary key default 1 check (id = 1),
  school_id                uuid not null default public.ssa_school_id(),
  name                     text not null,
  short_name               text,
  motto                    text,
  address                  text,
  phone                    text,
  email                    text,
  logo_url                 text,
  head_teacher_name        text,
  established_year         int,
  timezone                 text not null default 'Africa/Nairobi',
  currency                 text not null default 'KES',
  academic_year_start_month smallint not null default 1
    check (academic_year_start_month between 1 and 12),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create trigger school_profile_touch
  before update on public.school_profile
  for each row execute function public.fn_touch_updated_at();

insert into public.school_profile (id, name) values (1, 'Suzzie Springs Academy')
on conflict (id) do nothing;

-- 2.3 Invitations
create table if not exists public.invitations (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  email        text not null,
  full_name    text not null,
  role_id      uuid not null references public.roles(id) on delete restrict,
  sub_role     text,
  invited_by   uuid not null references auth.users(id),
  accepted_at  timestamptz,
  expires_at   timestamptz not null default (now() + interval '14 days'),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id),
  created_at   timestamptz not null default now()
);

create unique index if not exists invitations_pending_email_uniq
  on public.invitations (school_id, lower(email))
  where accepted_at is null and cancelled_at is null;

create index if not exists invitations_created_idx
  on public.invitations (school_id, created_at desc);

-- =============================================================================
-- 3. RLS — read policies only; writes go through RPCs
-- =============================================================================

alter table public.identity_profiles enable row level security;
create policy identity_profiles_read on public.identity_profiles
  for select using (
    id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.user.read'))
  );

alter table public.school_profile enable row level security;
create policy school_profile_read on public.school_profile
  for select using (auth.uid() is not null);

alter table public.invitations enable row level security;
create policy invitations_read on public.invitations
  for select using (
    (select public.has_permission((select auth.uid()), 'identity.user.read'))
  );

-- =============================================================================
-- 4. Users
-- =============================================================================

create or replace function public.identity_list_users(
  p_search    text,
  p_role_code text,
  p_status    text,
  p_limit     int default 50,
  p_offset    int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_total int;
  v_rows  jsonb;
begin
  if not public.has_permission(v_actor, 'identity.user.read') then
    raise exception 'Missing identity.user.read' using errcode = '42501';
  end if;

  with base as (
    select
      u.id,
      u.email,
      p.full_name,
      p.phone,
      p.avatar_url,
      case
        when p.disabled_at is not null then 'disabled'
        when exists (
          select 1 from public.invitations inv
          where lower(inv.email) = lower(u.email)
            and inv.accepted_at is null
            and inv.cancelled_at is null
        ) then 'invited'
        else 'active'
      end as status,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'role_id',   r.id,
              'role_code', r.code,
              'role_name', r.name,
              'sub_role',  ur.sub_role
            )
            order by r.name
          )
          from public.user_roles ur
          join public.roles r on r.id = ur.role_id
          where ur.user_id = u.id and ur.revoked_at is null
        ),
        '[]'::jsonb
      ) as roles,
      u.created_at
    from auth.users u
    left join public.identity_profiles p on p.id = u.id
    where
      (p_search is null or p_search = ''
        or u.email ilike '%' || p_search || '%'
        or coalesce(p.full_name, '') ilike '%' || p_search || '%')
      and (p_status is null or p_status = ''
        or (p_status = 'disabled' and p.disabled_at is not null)
        or (p_status = 'active'   and p.disabled_at is null)
        or (p_status = 'invited'  and exists (
          select 1 from public.invitations inv
          where lower(inv.email) = lower(u.email)
            and inv.accepted_at is null and inv.cancelled_at is null)))
      and (p_role_code is null or p_role_code = ''
        or exists (
          select 1 from public.user_roles ur2
          join public.roles r2 on r2.id = ur2.role_id
          where ur2.user_id = u.id and ur2.revoked_at is null
            and r2.code = p_role_code))
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.created_at desc), '[]'::jsonb)
  into v_total, v_rows
  from base b;

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_rows)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.identity_list_users(text, text, text, int, int) from public;
grant execute on function public.identity_list_users(text, text, text, int, int) to authenticated;

create or replace function public.identity_get_user(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out   jsonb;
begin
  if not public.has_permission(v_actor, 'identity.user.read') then
    raise exception 'Missing identity.user.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'full_name', p.full_name,
    'phone', p.phone,
    'avatar_url', p.avatar_url,
    'status', case
      when p.disabled_at is not null then 'disabled'
      when exists (
        select 1 from public.invitations inv
        where lower(inv.email) = lower(u.email)
          and inv.accepted_at is null and inv.cancelled_at is null
      ) then 'invited'
      else 'active'
    end,
    'roles', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id',            ur.id,
            'role_id',       r.id,
            'role_code',     r.code,
            'role_name',     r.name,
            'sub_role',      ur.sub_role,
            'granted_at',    ur.granted_at
          )
          order by r.name
        )
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = u.id and ur.revoked_at is null
      ),
      '[]'::jsonb
    ),
    'permission_grants', coalesce(
      (
        select jsonb_agg(jsonb_build_object(
          'id', upg.id, 'permission_code', upg.permission_code,
          'scope', upg.scope, 'granted_at', upg.granted_at
        ) order by upg.permission_code)
        from public.user_permission_grants upg
        where upg.user_id = u.id and upg.revoked_at is null
      ),
      '[]'::jsonb
    ),
    'permission_revokes', coalesce(
      (
        select jsonb_agg(jsonb_build_object(
          'id', upr.id, 'permission_code', upr.permission_code,
          'scope', upr.scope, 'reason', upr.reason, 'revoked_at', upr.revoked_at
        ) order by upr.permission_code)
        from public.user_permission_revokes upr
        where upr.user_id = u.id and upr.lifted_at is null
      ),
      '[]'::jsonb
    ),
    'created_at', u.created_at
  )
  into v_out
  from auth.users u
  left join public.identity_profiles p on p.id = u.id
  where u.id = p_user_id;

  if v_out is null then
    raise exception 'User not found: %', p_user_id using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.identity_get_user(uuid) from public;
grant execute on function public.identity_get_user(uuid) to authenticated;

create or replace function public.identity_update_user(
  p_user_id    uuid,
  p_full_name  text,
  p_phone      text,
  p_avatar_url text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.user.update') then
    raise exception 'Missing identity.user.update' using errcode = '42501';
  end if;
  if p_user_id = v_actor then
    raise exception 'Cannot update self via admin path' using errcode = '42501';
  end if;

  insert into public.identity_profiles (id, full_name, phone, avatar_url)
  values (p_user_id, p_full_name, p_phone, p_avatar_url)
  on conflict (id) do update set
    full_name  = excluded.full_name,
    phone      = excluded.phone,
    avatar_url = excluded.avatar_url;

  perform public.fn_permission_audit(
    'user.updated', v_actor, p_user_id, 'user',
    jsonb_build_object(
      'full_name', p_full_name, 'phone', p_phone, 'avatar_url', p_avatar_url
    )
  );
end;
$$;

revoke all on function public.identity_update_user(uuid, text, text, text) from public;
grant execute on function public.identity_update_user(uuid, text, text, text) to authenticated;

create or replace function public.identity_disable_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.user.disable') then
    raise exception 'Missing identity.user.disable' using errcode = '42501';
  end if;
  if p_user_id = v_actor then
    raise exception 'Cannot disable self' using errcode = '42501';
  end if;

  insert into public.identity_profiles (id) values (p_user_id)
  on conflict (id) do nothing;

  update public.identity_profiles
  set disabled_at = now(), disabled_by = v_actor
  where id = p_user_id and disabled_at is null;

  perform public.fn_permission_audit('user.disabled', v_actor, p_user_id, 'user', '{}'::jsonb);
end;
$$;

revoke all on function public.identity_disable_user(uuid) from public;
grant execute on function public.identity_disable_user(uuid) to authenticated;

create or replace function public.identity_enable_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.user.disable') then
    raise exception 'Missing identity.user.disable' using errcode = '42501';
  end if;

  update public.identity_profiles
  set disabled_at = null, disabled_by = null
  where id = p_user_id and disabled_at is not null;

  perform public.fn_permission_audit('user.enabled', v_actor, p_user_id, 'user', '{}'::jsonb);
end;
$$;

revoke all on function public.identity_enable_user(uuid) from public;
grant execute on function public.identity_enable_user(uuid) to authenticated;

-- =============================================================================
-- 5. Role assignment — sub_role-aware wrapper over 0003's assign_role
-- =============================================================================

create or replace function public.identity_assign_role(
  p_target_user_id uuid,
  p_role_code      text,
  p_sub_role       text,
  p_reason         text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_role_id     uuid;
  v_assignment  uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not public.has_permission(v_actor, 'identity.role.manage') then
    raise exception 'Missing identity.role.manage' using errcode = '42501';
  end if;
  if p_target_user_id = v_actor then
    raise exception 'Cannot assign role to self' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  select id into v_role_id from public.roles where code = p_role_code;
  if v_role_id is null then
    raise exception 'Unknown role: %', p_role_code using errcode = '22023';
  end if;

  insert into public.user_roles (user_id, role_id, granted_by, sub_role)
  values (p_target_user_id, v_role_id, v_actor, p_sub_role)
  on conflict (user_id, role_id) where revoked_at is null do nothing
  returning id into v_assignment;

  if v_assignment is null then
    select id into v_assignment from public.user_roles
    where user_id = p_target_user_id and role_id = v_role_id and revoked_at is null;
  else
    perform public.fn_permission_audit(
      'role.granted', v_actor, p_target_user_id, p_role_code,
      jsonb_build_object('reason', p_reason, 'sub_role', p_sub_role)
    );
  end if;

  return v_assignment;
end;
$$;

revoke all on function public.identity_assign_role(uuid, text, text, text) from public;
grant execute on function public.identity_assign_role(uuid, text, text, text) to authenticated;

-- =============================================================================
-- 6. Roles
-- =============================================================================

create or replace function public.identity_list_roles()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'code', r.code,
        'name', r.name,
        'is_system', r.is_system,
        'permission_count', (
          select count(*) from public.role_permissions rp where rp.role_id = r.id
        ),
        'user_count', (
          select count(*) from public.user_roles ur
          where ur.role_id = r.id and ur.revoked_at is null
        )
      ) order by r.is_system desc, r.name
    ),
    '[]'::jsonb
  )
  from public.roles r
  where (select public.has_permission((select auth.uid()), 'identity.role.read'));
$$;

revoke all on function public.identity_list_roles() from public;
grant execute on function public.identity_list_roles() to authenticated;

create or replace function public.identity_get_role(p_role_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out   jsonb;
begin
  if not public.has_permission(v_actor, 'identity.role.read') then
    raise exception 'Missing identity.role.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', r.id,
    'code', r.code,
    'name', r.name,
    'is_system', r.is_system,
    'permissions', coalesce(
      (select jsonb_agg(rp.permission_code order by rp.permission_code)
       from public.role_permissions rp where rp.role_id = r.id),
      '[]'::jsonb
    )
  )
  into v_out
  from public.roles r where r.id = p_role_id;

  if v_out is null then
    raise exception 'Role not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.identity_get_role(uuid) from public;
grant execute on function public.identity_get_role(uuid) to authenticated;

create or replace function public.identity_create_role(
  p_code             text,
  p_name             text,
  p_permission_codes text[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if not public.has_permission(v_actor, 'identity.role.manage') then
    raise exception 'Missing identity.role.manage' using errcode = '42501';
  end if;
  if p_code is null or length(trim(p_code)) < 2 then
    raise exception 'Role code required' using errcode = '22023';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Role name required' using errcode = '22023';
  end if;

  insert into public.roles (code, name, is_system)
  values (p_code, p_name, false)
  returning id into v_id;

  if p_permission_codes is not null and array_length(p_permission_codes, 1) > 0 then
    insert into public.role_permissions (role_id, permission_code)
    select v_id, unnest(p_permission_codes)
    on conflict do nothing;
  end if;

  perform public.fn_permission_audit(
    'role.created', v_actor, null, p_code,
    jsonb_build_object('name', p_name, 'permission_codes', to_jsonb(p_permission_codes))
  );
  return v_id;
end;
$$;

revoke all on function public.identity_create_role(text, text, text[]) from public;
grant execute on function public.identity_create_role(text, text, text[]) to authenticated;

create or replace function public.identity_update_role(
  p_role_id          uuid,
  p_name             text,
  p_permission_codes text[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_role_code text;
begin
  if not public.has_permission(v_actor, 'identity.role.manage') then
    raise exception 'Missing identity.role.manage' using errcode = '42501';
  end if;

  select code into v_role_code from public.roles where id = p_role_id;
  if v_role_code is null then
    raise exception 'Role not found' using errcode = '02000';
  end if;
  if v_role_code = 'super_admin' then
    raise exception 'super_admin cannot be modified' using errcode = '42501';
  end if;

  if p_name is not null and length(trim(p_name)) >= 2 then
    update public.roles set name = p_name where id = p_role_id;
  end if;

  if p_permission_codes is not null then
    delete from public.role_permissions where role_id = p_role_id;
    if array_length(p_permission_codes, 1) > 0 then
      insert into public.role_permissions (role_id, permission_code)
      select p_role_id, unnest(p_permission_codes)
      on conflict do nothing;
    end if;
  end if;

  perform public.fn_permission_audit(
    'role.updated', v_actor, null, v_role_code,
    jsonb_build_object('name', p_name, 'permission_codes', to_jsonb(p_permission_codes))
  );
end;
$$;

revoke all on function public.identity_update_role(uuid, text, text[]) from public;
grant execute on function public.identity_update_role(uuid, text, text[]) to authenticated;

create or replace function public.identity_delete_role(p_role_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_role_code text;
  v_is_system boolean;
  v_users     int;
begin
  if not public.has_permission(v_actor, 'identity.role.manage') then
    raise exception 'Missing identity.role.manage' using errcode = '42501';
  end if;

  select code, is_system into v_role_code, v_is_system
  from public.roles where id = p_role_id;
  if v_role_code is null then
    raise exception 'Role not found' using errcode = '02000';
  end if;
  if v_is_system then
    raise exception 'System roles cannot be deleted' using errcode = '42501';
  end if;

  select count(*) into v_users
  from public.user_roles where role_id = p_role_id and revoked_at is null;
  if v_users > 0 then
    raise exception 'Role is assigned to % user(s); unassign first', v_users
      using errcode = '23503';
  end if;

  delete from public.roles where id = p_role_id;

  perform public.fn_permission_audit('role.deleted', v_actor, null, v_role_code, '{}'::jsonb);
end;
$$;

revoke all on function public.identity_delete_role(uuid) from public;
grant execute on function public.identity_delete_role(uuid) to authenticated;

-- =============================================================================
-- 7. Permissions catalog convenience read
-- =============================================================================

create or replace function public.identity_list_permissions()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'code', p.code, 'domain', p.domain,
        'scope_kind', p.scope_kind, 'description', p.description
      ) order by p.domain, p.code
    ),
    '[]'::jsonb
  )
  from public.permissions p
  where (select public.has_permission((select auth.uid()), 'identity.permission.read'));
$$;

revoke all on function public.identity_list_permissions() from public;
grant execute on function public.identity_list_permissions() to authenticated;

-- =============================================================================
-- 8. School profile
-- =============================================================================

create or replace function public.identity_update_school_profile(p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.school_profile.manage') then
    raise exception 'Missing identity.school_profile.manage' using errcode = '42501';
  end if;

  update public.school_profile set
    name          = case when p_patch ? 'name'          then p_patch->>'name'          else name          end,
    short_name    = case when p_patch ? 'short_name'    then p_patch->>'short_name'    else short_name    end,
    motto         = case when p_patch ? 'motto'         then p_patch->>'motto'         else motto         end,
    address       = case when p_patch ? 'address'       then p_patch->>'address'       else address       end,
    phone         = case when p_patch ? 'phone'         then p_patch->>'phone'         else phone         end,
    email         = case when p_patch ? 'email'         then p_patch->>'email'         else email         end,
    logo_url      = case when p_patch ? 'logo_url'      then p_patch->>'logo_url'      else logo_url      end,
    head_teacher_name = case when p_patch ? 'head_teacher_name'
                             then p_patch->>'head_teacher_name' else head_teacher_name end,
    established_year = case when p_patch ? 'established_year'
                            then nullif(p_patch->>'established_year','')::int else established_year end,
    timezone      = case when p_patch ? 'timezone'      then p_patch->>'timezone'      else timezone      end,
    currency      = case when p_patch ? 'currency'      then p_patch->>'currency'      else currency      end,
    academic_year_start_month = case when p_patch ? 'academic_year_start_month'
                                     then (p_patch->>'academic_year_start_month')::smallint
                                     else academic_year_start_month end
  where id = 1;

  perform public.fn_permission_audit(
    'school_profile.updated', v_actor, null, 'school_profile',
    jsonb_build_object('patch', p_patch)
  );
end;
$$;

revoke all on function public.identity_update_school_profile(jsonb) from public;
grant execute on function public.identity_update_school_profile(jsonb) to authenticated;

-- =============================================================================
-- 9. Invitations
-- =============================================================================

create or replace function public.identity_invite_user(
  p_email     text,
  p_full_name text,
  p_role_id   uuid,
  p_sub_role  text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
  v_role  record;
begin
  if not public.has_permission(v_actor, 'identity.user.create') then
    raise exception 'Missing identity.user.create' using errcode = '42501';
  end if;
  if p_email is null or position('@' in p_email) = 0 then
    raise exception 'Invalid email' using errcode = '22023';
  end if;
  if p_full_name is null or length(trim(p_full_name)) < 2 then
    raise exception 'Full name required' using errcode = '22023';
  end if;

  select id, code into v_role from public.roles where id = p_role_id;
  if v_role.id is null then
    raise exception 'Unknown role_id' using errcode = '22023';
  end if;
  if v_role.code = 'super_admin' then
    raise exception 'Cannot invite super_admin via invitation' using errcode = '42501';
  end if;

  if exists (select 1 from auth.users where lower(email) = lower(p_email)) then
    raise exception 'User already exists: %', p_email using errcode = '23505';
  end if;

  insert into public.invitations (email, full_name, role_id, sub_role, invited_by)
  values (lower(p_email), p_full_name, p_role_id, p_sub_role, v_actor)
  returning id into v_id;

  perform public.fn_permission_audit(
    'user.invited', v_actor, null, lower(p_email),
    jsonb_build_object('role_code', v_role.code, 'sub_role', p_sub_role)
  );
  return v_id;
end;
$$;

revoke all on function public.identity_invite_user(text, text, uuid, text) from public;
grant execute on function public.identity_invite_user(text, text, uuid, text) to authenticated;

create or replace function public.identity_list_invitations(p_status text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.user.read') then
    raise exception 'Missing identity.user.read' using errcode = '42501';
  end if;

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', i.id,
          'email', i.email,
          'full_name', i.full_name,
          'role_code', r.code,
          'role_name', r.name,
          'sub_role', i.sub_role,
          'invited_by', i.invited_by,
          'accepted_at', i.accepted_at,
          'cancelled_at', i.cancelled_at,
          'expires_at', i.expires_at,
          'created_at', i.created_at,
          'status', case
            when i.accepted_at is not null then 'accepted'
            when i.cancelled_at is not null then 'cancelled'
            when i.expires_at < now() then 'expired'
            else 'pending'
          end
        ) order by i.created_at desc
      ),
      '[]'::jsonb
    )
    from public.invitations i
    join public.roles r on r.id = i.role_id
    where p_status is null or p_status = '' or (
      case
        when i.accepted_at is not null then 'accepted'
        when i.cancelled_at is not null then 'cancelled'
        when i.expires_at < now() then 'expired'
        else 'pending'
      end = p_status
    )
  );
end;
$$;

revoke all on function public.identity_list_invitations(text) from public;
grant execute on function public.identity_list_invitations(text) to authenticated;

create or replace function public.identity_cancel_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
begin
  if not public.has_permission(v_actor, 'identity.user.create') then
    raise exception 'Missing identity.user.create' using errcode = '42501';
  end if;

  update public.invitations
  set cancelled_at = now(), cancelled_by = v_actor
  where id = p_invitation_id
    and accepted_at is null and cancelled_at is null
  returning email into v_email;

  if v_email is null then
    raise exception 'Invitation not cancellable' using errcode = '02000';
  end if;

  perform public.fn_permission_audit(
    'invitation.cancelled', v_actor, null, v_email, '{}'::jsonb
  );
end;
$$;

revoke all on function public.identity_cancel_invitation(uuid) from public;
grant execute on function public.identity_cancel_invitation(uuid) to authenticated;

-- =============================================================================
-- 10. Audit read — reads the existing permission_audit table
-- =============================================================================

create or replace function public.identity_list_audit(
  p_actor_id    uuid,
  p_event_type  text,
  p_subject_id  uuid,
  p_from        timestamptz,
  p_to          timestamptz,
  p_limit       int default 50,
  p_offset      int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.audit.read') then
    raise exception 'Missing identity.audit.read' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'items', coalesce(
        (select jsonb_agg(row_to_json(a.*) order by a.created_at desc)
         from (
           select id, event_type, actor_id, subject_user_id, target_ref,
                  payload, created_at
           from public.permission_audit
           where (p_actor_id is null or actor_id = p_actor_id)
             and (p_event_type is null or p_event_type = '' or event_type = p_event_type)
             and (p_subject_id is null or subject_user_id = p_subject_id)
             and (p_from is null or created_at >= p_from)
             and (p_to   is null or created_at <= p_to)
           order by created_at desc
           offset greatest(p_offset, 0)
           limit greatest(p_limit, 1)
         ) a),
        '[]'::jsonb
      )
    )
  );
end;
$$;

revoke all on function public.identity_list_audit(uuid, text, uuid, timestamptz, timestamptz, int, int) from public;
grant execute on function public.identity_list_audit(uuid, text, uuid, timestamptz, timestamptz, int, int) to authenticated;

-- =============================================================================
-- 11. Impersonation preview (read-only; JWT minting deferred to v1.1)
-- =============================================================================

create or replace function public.identity_impersonate_preview(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'identity.user.impersonate') then
    raise exception 'Missing identity.user.impersonate' using errcode = '42501';
  end if;
  if p_user_id = v_actor then
    raise exception 'Cannot preview self' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'user_id', p_user_id,
    'roles', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'role_code', r.code, 'role_name', r.name, 'sub_role', ur.sub_role
      ) order by r.name)
       from public.user_roles ur
       join public.roles r on r.id = ur.role_id
       where ur.user_id = p_user_id and ur.revoked_at is null),
      '[]'::jsonb
    ),
    'effective_permissions', coalesce(
      (select jsonb_agg(perm order by perm)
       from (
         select distinct p.code as perm
         from public.user_roles ur
         join public.role_permissions rp on rp.role_id = ur.role_id
         join public.permissions p on p.code = rp.permission_code
         where ur.user_id = p_user_id and ur.revoked_at is null
         union
         select upg.permission_code
         from public.user_permission_grants upg
         where upg.user_id = p_user_id and upg.revoked_at is null
       ) x
       where not exists (
         select 1 from public.user_permission_revokes upr
         where upr.user_id = p_user_id
           and upr.permission_code = x.perm
           and upr.lifted_at is null
       )),
      '[]'::jsonb
    )
  );
end;
$$;

revoke all on function public.identity_impersonate_preview(uuid) from public;
grant execute on function public.identity_impersonate_preview(uuid) to authenticated;

-- =============================================================================
-- 12. Auth user created trigger — create identity_profiles + apply invitation
-- =============================================================================

create or replace function public.identity_handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv record;
begin
  insert into public.identity_profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email)
  )
  on conflict (id) do nothing;

  select * into v_inv
  from public.invitations
  where lower(email) = lower(new.email)
    and accepted_at is null
    and cancelled_at is null
    and expires_at > now()
  order by created_at desc
  limit 1;

  if v_inv.id is not null then
    insert into public.user_roles (user_id, role_id, granted_by, sub_role)
    values (new.id, v_inv.role_id, v_inv.invited_by, v_inv.sub_role)
    on conflict (user_id, role_id) where revoked_at is null do nothing;

    update public.invitations
    set accepted_at = now()
    where id = v_inv.id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.identity_handle_auth_user_created();

-- =============================================================================
-- 13. Realtime — invitations and school_profile
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'invitations'
  ) then
    alter publication supabase_realtime add table public.invitations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'school_profile'
  ) then
    alter publication supabase_realtime add table public.school_profile;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'identity_profiles'
  ) then
    alter publication supabase_realtime add table public.identity_profiles;
  end if;
end $$;