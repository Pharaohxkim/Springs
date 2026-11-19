-- 0009_job_worker_support.sql — Support tables for the Phase J worker.
-- Adds retry backoff, a stale-job fail-safe, and scheduled cleanup crons.

alter table public.jobs
  add column next_attempt_at timestamptz not null default now();

create index jobs_ready_idx on public.jobs (next_attempt_at, created_at)
  where status = 'queued';

-- =============================================================================
-- Stale job fail-safe — jobs running > 60min are marked failed.
-- Called by pg_cron every 15 minutes.
-- =============================================================================

create or replace function public.fail_stale_jobs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update public.jobs
  set status = 'failed',
      error = coalesce(error, 'Timed out — worker did not respond'),
      completed_at = now()
  where status = 'running'
    and started_at < now() - interval '60 minutes';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.fail_stale_jobs() from public;

-- =============================================================================
-- Enqueue-from-cron helper — used by pg_cron schedules below.
-- Runs as service role, bypasses user context.
-- =============================================================================

create or replace function public.enqueue_scheduled_job(
  p_kind   text,
  p_params jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.jobs (user_id, kind, params, max_attempts)
  values (
    -- System jobs are owned by the deployment's super_admin.
    -- We pick the first super_admin as the owner (audit trail intact).
    (select ur.user_id from public.user_roles ur
     join public.roles r on r.id = ur.role_id
     where r.code = 'super_admin' and ur.revoked_at is null
     order by ur.granted_at asc
     limit 1),
    p_kind,
    p_params,
    3
  )
  returning id into v_id;

  perform pg_notify('jobs:queued', v_id::text);
  return v_id;
end;
$$;

revoke all on function public.enqueue_scheduled_job(text, jsonb) from public;

-- =============================================================================
-- pg_cron schedules (only if pg_cron is available)
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Nightly notification cleanup (03:00 EAT = 00:00 UTC)
    perform cron.schedule(
      'cleanup-notifications',
      '0 0 * * *',
      $cron$ select public.enqueue_scheduled_job('cleanup_notifications', '{}'::jsonb) $cron$
    );

    -- Stale job fail-safe (every 15 minutes)
    perform cron.schedule(
      'fail-stale-jobs',
      '*/15 * * * *',
      $cron$ select public.fail_stale_jobs() $cron$
    );
  end if;
exception when others then
  raise notice 'pg_cron unavailable, skipping schedules: %', sqlerrm;
end $$;