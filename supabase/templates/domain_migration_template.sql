-- NNNN_<domain>_<slug>.sql — Domain <N>: <name>
-- Owner: Domain <N> freeze contract
-- Every domain migration follows this skeleton. Deviations must be noted in
-- the domain's freeze doc under "Migration deviations."

-- =============================================================================
-- 1. Enums
-- =============================================================================

-- create type public.<domain>_<entity>_<attr> as enum ('value_1', 'value_2');

-- =============================================================================
-- 2. Tables
-- Every table: id uuid PK, school_id uuid NOT NULL DEFAULT ssa_school_id(),
-- created_at/updated_at timestamptz, plus per-domain columns.
-- =============================================================================

-- create table public.<domain>_<entity> (
--   id uuid primary key default gen_random_uuid(),
--   school_id uuid not null default public.ssa_school_id(),
--   -- ... entity columns ...
--   created_at timestamptz not null default now(),
--   updated_at timestamptz not null default now()
-- );

-- =============================================================================
-- 3. Indexes
-- =============================================================================

-- create index <domain>_<entity>_<cols>_idx on public.<domain>_<entity> (...);
-- create unique index <domain>_<entity>_<semantic>_uniq on public.<domain>_<entity> (...)
--   where ...;

-- =============================================================================
-- 4. Constraints (named CHECKs)
-- =============================================================================

-- alter table public.<domain>_<entity>
--   add constraint <domain>_<entity>_<semantic>_check check (...);

-- =============================================================================
-- 5. Triggers
-- =============================================================================

-- create trigger <domain>_<entity>_touch
--   before update on public.<domain>_<entity>
--   for each row execute function public.fn_touch_updated_at();

-- =============================================================================
-- 6. RLS — enable + read policy; writes go through RPCs only
--
-- IMPORTANT: every has_permission() call is wrapped in `(select ...)`.
-- This forces PostgreSQL to evaluate the function ONCE per statement
-- instead of once per row. Without this, an RLS-protected read of N rows
-- triggers N permission checks — catastrophic on list views.
--
--   GOOD:  (select public.has_permission((select auth.uid()), '...'))
--   BAD:   public.has_permission(auth.uid(), '...')
-- =============================================================================

-- alter table public.<domain>_<entity> enable row level security;
--
-- create policy <domain>_<entity>_read on public.<domain>_<entity>
--   for select using (
--     (select public.has_permission((select auth.uid()), '<domain>.<entity>.read'))
--   );
--
-- -- Scoped example: a stream-scoped permission plus a domain-data ownership
-- -- check (class teacher of that stream). Both must pass.
-- create policy <domain>_<entity>_read_scoped on public.<domain>_<entity>
--   for select using (
--     (select public.has_permission((select auth.uid()), '<domain>.<entity>.read'))
--     and exists (
--       select 1 from public.<owner_table> o
--       where o.<fk_to_entity> = <domain>_<entity>.id
--         and o.<owner_column> = (select auth.uid())
--     )
--   );

-- NOTE on scope semantics:
--   - `has_permission(uid, perm)` (no scope) matches only global grants.
--   - `has_permission(uid, perm, scope_json)` matches global grants PLUS
--     grants whose scope equals scope_json.
--   - Role-granted permissions are always global. Scope is used only for
--     direct per-user grants/revokes.
--   - Domain-data ownership (class teacher of a stream, owner of an
--     allocation) is enforced by the RLS policy itself, not by has_permission.
--     has_permission gates "can this kind of user do this kind of thing";
--     domain data gates "on which rows".

-- =============================================================================
-- 7. RPCs — guard every mutation and sensitive read
-- =============================================================================

-- create or replace function public.<verb>_<domain>_<noun>(...)
-- returns ...
-- language plpgsql
-- security definer
-- set search_path = public
-- as $$
-- begin
--   if not (select public.has_permission(auth.uid(), '<domain>.<entity>.<action>')) then
--     raise exception 'Missing <permission>' using errcode = '42501';
--   end if;
--   -- ... logic ...
-- end;
-- $$;
--
-- revoke all on function public.<verb>_<domain>_<noun>(...) from public;
-- grant execute on function public.<verb>_<domain>_<noun>(...) to authenticated;

-- =============================================================================
-- 8. Seed (idempotent)
-- =============================================================================

-- =============================================================================
-- 9. Realtime publication
-- =============================================================================

-- do $$ begin
--   if not exists (
--     select 1 from pg_publication_tables
--     where pubname = 'supabase_realtime'
--       and schemaname = 'public'
--       and tablename = '<domain>_<entity>'
--   ) then
--     alter publication supabase_realtime add table public.<domain>_<entity>;
--   end if;
-- end $$;