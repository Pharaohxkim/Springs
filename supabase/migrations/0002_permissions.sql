-- 0002_permissions.sql — Capability-based authorization core.
-- A2 §Model + A2 §Enforcement points.

-- =============================================================================
-- Catalog
-- =============================================================================

create table public.permissions (
  code         text primary key,
  domain       text not null,
  scope_kind   text not null default 'global'
               check (scope_kind in ('global', 'stream', 'subject', 'self')),
  description  text not null,
  created_at   timestamptz not null default now()
);

create index permissions_domain_idx on public.permissions (domain);

create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  code        text not null,
  name        text not null,
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index roles_school_code_uniq on public.roles (school_id, code);
create index roles_is_system_idx on public.roles (is_system) where is_system = true;

create trigger roles_touch
  before update on public.roles
  for each row execute function public.fn_touch_updated_at();

create table public.role_permissions (
  role_id          uuid not null references public.roles(id) on delete cascade,
  permission_code  text not null references public.permissions(code) on delete cascade,
  created_at       timestamptz not null default now(),
  primary key (role_id, permission_code)
);

create index role_permissions_perm_idx on public.role_permissions (permission_code);

-- =============================================================================
-- User → role assignments
-- =============================================================================

create table public.user_roles (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null default public.ssa_school_id(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  role_id          uuid not null references public.roles(id) on delete restrict,
  granted_by       uuid references auth.users(id),
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  revoked_by       uuid references auth.users(id),
  revocation_reason text
);

create unique index user_roles_active_uniq
  on public.user_roles (user_id, role_id) where revoked_at is null;
create index user_roles_user_idx
  on public.user_roles (user_id) where revoked_at is null;

-- =============================================================================
-- Direct grants (additive) and revokes (subtractive)
-- =============================================================================

create table public.user_permission_grants (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null default public.ssa_school_id(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  permission_code  text not null references public.permissions(code) on delete cascade,
  scope            jsonb not null default '{}'::jsonb,
  granted_by       uuid references auth.users(id),
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  revoked_by       uuid references auth.users(id),
  revocation_reason text
);

create unique index user_permission_grants_active_uniq
  on public.user_permission_grants (user_id, permission_code, scope)
  where revoked_at is null;

create table public.user_permission_revokes (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null default public.ssa_school_id(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  permission_code  text not null references public.permissions(code) on delete cascade,
  scope            jsonb not null default '{}'::jsonb,
  revoked_by       uuid references auth.users(id),
  revoked_at       timestamptz not null default now(),
  reason           text not null,
  lifted_at        timestamptz,
  lifted_by        uuid references auth.users(id)
);

create unique index user_permission_revokes_active_uniq
  on public.user_permission_revokes (user_id, permission_code, scope)
  where lifted_at is null;

-- =============================================================================
-- Audit
-- =============================================================================

create table public.permission_audit (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null default public.ssa_school_id(),
  event_type       text not null,
  actor_id         uuid references auth.users(id),
  subject_user_id  uuid references auth.users(id),
  target_ref       text,
  payload          jsonb,
  created_at       timestamptz not null default now()
);

create index permission_audit_actor_idx    on public.permission_audit (actor_id);
create index permission_audit_subject_idx  on public.permission_audit (subject_user_id);
create index permission_audit_created_idx  on public.permission_audit (created_at desc);

-- =============================================================================
-- has_permission() — the single authorization primitive
-- =============================================================================

create or replace function public.has_permission(
  uid   uuid,
  perm  text,
  scope jsonb default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when uid is null then false

      when exists (
        select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = uid
          and r.code = 'super_admin'
          and ur.revoked_at is null
      ) then true

      when exists (
        select 1 from public.user_permission_revokes upr
        where upr.user_id = uid
          and upr.permission_code = perm
          and upr.lifted_at is null
          and (scope is null or upr.scope = '{}'::jsonb or upr.scope = scope)
      ) then false

      when exists (
        select 1 from public.user_permission_grants upg
        where upg.user_id = uid
          and upg.permission_code = perm
          and upg.revoked_at is null
          and (scope is null or upg.scope = '{}'::jsonb or upg.scope = scope)
      ) then true

      when exists (
        select 1
        from public.user_roles ur
        join public.role_permissions rp on rp.role_id = ur.role_id
        where ur.user_id = uid
          and ur.revoked_at is null
          and rp.permission_code = perm
      ) then true

      else false
    end;
$$;

revoke all on function public.has_permission(uuid, text, jsonb) from public;
grant execute on function public.has_permission(uuid, text, jsonb) to authenticated, anon;

-- =============================================================================
-- get_my_permissions() — must mirror has_permission() exactly.
--
-- v1 bug fixed: super_admin has everything via has_permission()'s bypass,
-- but this function returned only role-granted permissions → the client
-- would hide all UI for the one account with total access.
-- =============================================================================

create or replace function public.get_my_permissions()
returns table (permission_code text, scope jsonb)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_is_super boolean;
begin
  if v_actor is null then
    return;
  end if;

  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor
      and r.code = 'super_admin'
      and ur.revoked_at is null
  ) into v_is_super;

  if v_is_super then
    return query
      select p.code as permission_code, '{}'::jsonb as scope
      from public.permissions p;
    return;
  end if;

  return query
    select distinct p.permission_code, p.scope
    from (
      select rp.permission_code, '{}'::jsonb as scope
      from public.user_roles ur
      join public.role_permissions rp on rp.role_id = ur.role_id
      where ur.user_id = v_actor and ur.revoked_at is null
      union all
      select upg.permission_code, upg.scope
      from public.user_permission_grants upg
      where upg.user_id = v_actor and upg.revoked_at is null
    ) p
    where not exists (
      select 1 from public.user_permission_revokes upr
      where upr.user_id = v_actor
        and upr.permission_code = p.permission_code
        and upr.lifted_at is null
        and (upr.scope = '{}'::jsonb or upr.scope = p.scope)
    );
end;
$$;

revoke all on function public.get_my_permissions() from public;
grant execute on function public.get_my_permissions() to authenticated;

-- =============================================================================
-- RLS
--
-- Every policy wraps has_permission() in `(select ...)`. This forces a single
-- evaluation per statement instead of per row — the pattern every domain will
-- copy from the migration template. Without it, a class teacher reading 500
-- registers triggers 500 permission checks.
-- =============================================================================

alter table public.permissions enable row level security;
create policy permissions_read on public.permissions
  for select using (auth.uid() is not null);

alter table public.roles enable row level security;
create policy roles_read on public.roles
  for select using (auth.uid() is not null);

alter table public.role_permissions enable row level security;
create policy role_permissions_read on public.role_permissions
  for select using (auth.uid() is not null);

alter table public.user_roles enable row level security;
create policy user_roles_read on public.user_roles
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.role.read'))
  );

alter table public.user_permission_grants enable row level security;
create policy user_permission_grants_read on public.user_permission_grants
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.permission.read'))
  );

alter table public.user_permission_revokes enable row level security;
create policy user_permission_revokes_read on public.user_permission_revokes
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.permission.read'))
  );

alter table public.permission_audit enable row level security;
create policy permission_audit_read on public.permission_audit
  for select using (
    subject_user_id = (select auth.uid())
    or actor_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.audit.read'))
  );

-- =============================================================================
-- Realtime
-- =============================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_roles'
  ) then
    alter publication supabase_realtime add table public.user_roles;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_permission_grants'
  ) then
    alter publication supabase_realtime add table public.user_permission_grants;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_permission_revokes'
  ) then
    alter publication supabase_realtime add table public.user_permission_revokes;
  end if;
end $$;