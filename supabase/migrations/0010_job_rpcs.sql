-- 0010_job_rpcs.sql — Atomic claim + retry helpers used by the worker.
-- These run as service_role (bypass RLS). The worker authenticates with the
-- service-role key, so no `has_permission` check is needed.

create or replace function public.claim_job(p_job_id uuid)
returns table (
  id          uuid,
  user_id     uuid,
  kind        text,
  params      jsonb,
  attempts    integer,
  max_attempts integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    update public.jobs
    set status = 'running',
        started_at = now(),
        attempts = attempts + 1,
        updated_at = now()
    where id = p_job_id
      and status = 'queued'
      and next_attempt_at <= now()
    returning
      jobs.id, jobs.user_id, jobs.kind, jobs.params,
      jobs.attempts, jobs.max_attempts;
end;
$$;

revoke all on function public.claim_job(uuid) from public;
-- Intentionally no grant to authenticated — worker only.

create or replace function public.retry_job(
  p_job_id          uuid,
  p_error           text,
  p_backoff_seconds integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attempts     int;
  v_max_attempts int;
begin
  select attempts, max_attempts
  into v_attempts, v_max_attempts
  from public.jobs
  where id = p_job_id;

  if v_attempts >= v_max_attempts then
    update public.jobs
    set status = 'failed',
        error = p_error,
        completed_at = now(),
        updated_at = now()
    where id = p_job_id;
    return;
  end if;

  update public.jobs
  set status = 'queued',
      error = p_error,
      started_at = null,
      next_attempt_at = now() + (p_backoff_seconds || ' seconds')::interval,
      updated_at = now()
  where id = p_job_id;

  perform pg_notify('jobs:queued', p_job_id::text);
end;
$$;

revoke all on function public.retry_job(uuid, text, integer) from public;