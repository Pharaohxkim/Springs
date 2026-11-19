-- 0001_foundation.sql — Foundation primitives every other migration depends on.
-- Ownership: pre-domain (foundation). Never edited once applied.

-- =============================================================================
-- School identity
-- =============================================================================

-- Exactly one row per deployment. This row's `id` is the school_id used
-- everywhere. Domain 0's `school_profile` will reference this via FK.
-- 0001_foundation.sql — Foundation primitives every other migration depends on.
-- Ownership: pre-domain (foundation). Never edited once applied.

create table public.foundation_school (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now()
);

create unique index foundation_school_singleton on public.foundation_school ((true));

insert into public.foundation_school (id) values (gen_random_uuid());

alter table public.foundation_school enable row level security;

create policy foundation_school_read on public.foundation_school
  for select using (auth.uid() is not null);

-- Canonical school_id for DEFAULT clauses. Server-only in practice:
-- SECURITY DEFINER RPCs run as `postgres` (bypass grants), and only
-- authenticated sessions can insert into domain tables.
create or replace function public.ssa_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.foundation_school limit 1;
$$;

revoke all on function public.ssa_school_id() from public;
grant execute on function public.ssa_school_id() to authenticated;

create or replace function public.get_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select public.ssa_school_id();
$$;

revoke all on function public.get_school_id() from public;
grant execute on function public.get_school_id() to authenticated;

create or replace function public.fn_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.fn_touch_updated_at() from public;