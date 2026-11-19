-- 0011_observability.sql — Logs, analytics, client errors, feature flags.
-- All observability data lives in Postgres. No external tracking by default.

-- =============================================================================
-- New permission: foundation.feature_flag.manage
-- =============================================================================

insert into public.permissions (code, domain, scope_kind, description) values
  ('foundation.feature_flag.manage', 'foundation', 'global', 'Toggle feature flags and rollout percentages')
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_code)
select r.id, 'foundation.feature_flag.manage'
from public.roles r
where r.code = 'principal'
on conflict do nothing;

-- =============================================================================
-- app_logs — structured logs from the frontend, batched
-- =============================================================================

create table public.app_logs (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  user_id     uuid references auth.users(id) on delete set null,
  level       text not null check (level in ('debug', 'info', 'warn', 'error')),
  namespace   text not null,
  message     text not null,
  context     jsonb not null default '{}'::jsonb,
  trace_id    text,
  route       text,
  created_at  timestamptz not null default now()
);

create index app_logs_user_recent_idx on public.app_logs (user_id, created_at desc);
create index app_logs_level_recent_idx on public.app_logs (level, created_at desc)
  where level in ('warn', 'error');
create index app_logs_cleanup_idx on public.app_logs (created_at);

alter table public.app_logs enable row level security;

create policy app_logs_read on public.app_logs
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'foundation.health.read'))
  );

-- =============================================================================
-- analytics_events — typed by client catalog, validated structurally only
-- =============================================================================

create table public.analytics_events (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  user_id      uuid references auth.users(id) on delete set null,
  event_name   text not null,
  props        jsonb not null default '{}'::jsonb,
  route        text,
  session_id   text,
  created_at   timestamptz not null default now()
);

create index analytics_events_name_recent_idx on public.analytics_events (event_name, created_at desc);
create index analytics_events_user_recent_idx on public.analytics_events (user_id, created_at desc);
create index analytics_events_cleanup_idx on public.analytics_events (created_at);

alter table public.analytics_events enable row level security;

create policy analytics_events_read on public.analytics_events
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'analytics.dashboard.read'))
  );

-- =============================================================================
-- client_errors — every captured error, whether or not Sentry is configured
-- Also stores user-submitted descriptions ("report problem" flow)
-- =============================================================================

create table public.client_errors (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null default public.ssa_school_id(),
  user_id           uuid references auth.users(id) on delete set null,
  message           text not null,
  stack             text,
  route             text,
  user_agent        text,
  context           jsonb not null default '{}'::jsonb,
  sentry_event_id   text,
  description       text,
  created_at        timestamptz not null default now()
);

create index client_errors_user_recent_idx on public.client_errors (user_id, created_at desc);
create index client_errors_cleanup_idx on public.client_errors (created_at);
create index client_errors_recent_idx on public.client_errors (created_at desc);

alter table public.client_errors enable row level security;

create policy client_errors_read on public.client_errors
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'foundation.health.read'))
  );

-- =============================================================================
-- feature_flags — evaluated client-side, refreshed via realtime
-- =============================================================================

create table public.feature_flags (
  key          text primary key,
  enabled      boolean not null default false,
  rollout_pct  integer not null default 0 check (rollout_pct between 0 and 100),
  description  text,
  updated_at   timestamptz not null default now()
);

alter table public.feature_flags enable row level security;

create policy feature_flags_read on public.feature_flags
  for select using ((select auth.uid()) is not null);

create trigger feature_flags_touch
  before update on public.feature_flags
  for each row execute function public.fn_touch_updated_at();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feature_flags'
  ) then
    alter publication supabase_realtime add table public.feature_flags;
  end if;
end $$;

-- =============================================================================
-- RPCs — batched inserts with simple rate limits
-- =============================================================================

create or replace function public.log_app_events(p_events jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_recent int;
  v_inserted int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select count(*) into v_recent
  from public.app_logs
  where user_id = v_actor and created_at > now() - interval '1 minute';
  if v_recent > 500 then
    raise exception 'Log rate limit exceeded' using errcode = '42901';
  end if;

  insert into public.app_logs (user_id, level, namespace, message, context, trace_id, route)
  select
    v_actor,
    x.level,
    x.namespace,
    x.message,
    coalesce(x.context, '{}'::jsonb),
    x.trace_id,
    x.route
  from jsonb_to_recordset(p_events)
    as x(level text, namespace text, message text, context jsonb, trace_id text, route text)
  where x.level in ('info', 'warn', 'error')
    and x.namespace is not null
    and x.message is not null;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

revoke all on function public.log_app_events(jsonb) from public;
grant execute on function public.log_app_events(jsonb) to authenticated;

create or replace function public.log_analytics_events(p_events jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_recent int;
  v_inserted int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select count(*) into v_recent
  from public.analytics_events
  where user_id = v_actor and created_at > now() - interval '1 minute';
  if v_recent > 500 then
    raise exception 'Analytics rate limit exceeded' using errcode = '42901';
  end if;

  insert into public.analytics_events (user_id, event_name, props, route, session_id)
  select
    v_actor,
    x.event_name,
    coalesce(x.props, '{}'::jsonb),
    x.route,
    x.session_id
  from jsonb_to_recordset(p_events)
    as x(event_name text, props jsonb, route text, session_id text)
  where x.event_name is not null;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

revoke all on function public.log_analytics_events(jsonb) from public;
grant execute on function public.log_analytics_events(jsonb) to authenticated;

create or replace function public.log_client_error(
  p_id              uuid,
  p_message         text,
  p_stack           text,
  p_route           text,
  p_user_agent      text,
  p_context         jsonb,
  p_sentry_event_id text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.client_errors (
    id, user_id, message, stack, route, user_agent, context, sentry_event_id
  )
  values (
    p_id,
    auth.uid(),
    p_message,
    p_stack,
    p_route,
    p_user_agent,
    coalesce(p_context, '{}'::jsonb),
    p_sentry_event_id
  )
  on conflict (id) do nothing;

  return p_id;
end;
$$;

revoke all on function public.log_client_error(uuid, text, text, text, text, jsonb, text) from public;
grant execute on function public.log_client_error(uuid, text, text, text, text, jsonb, text) to authenticated;

create or replace function public.describe_client_error(p_id uuid, p_description text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_description is null or length(trim(p_description)) < 3 then
    raise exception 'Description required (>= 3 chars)' using errcode = '22023';
  end if;

  update public.client_errors
  set description = p_description
  where id = p_id and user_id = auth.uid();
end;
$$;

revoke all on function public.describe_client_error(uuid, text) from public;
grant execute on function public.describe_client_error(uuid, text) to authenticated;

create or replace function public.set_feature_flag(
  p_key          text,
  p_enabled      boolean,
  p_rollout_pct  integer,
  p_description  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'foundation.feature_flag.manage') then
    raise exception 'Missing foundation.feature_flag.manage' using errcode = '42501';
  end if;

  insert into public.feature_flags (key, enabled, rollout_pct, description)
  values (p_key, p_enabled, p_rollout_pct, p_description)
  on conflict (key) do update set
    enabled = excluded.enabled,
    rollout_pct = excluded.rollout_pct,
    description = excluded.description;
end;
$$;

revoke all on function public.set_feature_flag(text, boolean, integer, text) from public;
grant execute on function public.set_feature_flag(text, boolean, integer, text) to authenticated;

-- =============================================================================
-- Cleanup — single RPC, called nightly via pg_cron
-- =============================================================================

create or replace function public.cleanup_observability()
returns table (logs_deleted int, analytics_deleted int, errors_deleted int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_logs int;
  v_analytics int;
  v_errors int;
begin
  delete from public.app_logs
  where (level = 'info' and created_at < now() - interval '30 days')
     or (level in ('warn', 'error') and created_at < now() - interval '90 days');
  get diagnostics v_logs = row_count;

  delete from public.analytics_events
  where created_at < now() - interval '180 days';
  get diagnostics v_analytics = row_count;

  delete from public.client_errors
  where created_at < now() - interval '90 days';
  get diagnostics v_errors = row_count;

  return query select v_logs, v_analytics, v_errors;
end;
$$;

revoke all on function public.cleanup_observability() from public;

-- =============================================================================
-- pg_cron: nightly cleanup at 03:00 EAT
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'cleanup-observability') then
      perform cron.unschedule('cleanup-observability');
    end if;
    perform cron.schedule(
      'cleanup-observability',
      '0 0 * * *',
      $cron$ select public.cleanup_observability() $cron$
    );
  end if;
exception when others then
  raise notice 'pg_cron unavailable, skipping schedule: %', sqlerrm;
end $$;