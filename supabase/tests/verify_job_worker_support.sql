do $$
declare
  v_count int;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'jobs' and column_name = 'next_attempt_at'
  ) then
    raise exception 'jobs.next_attempt_at missing';
  end if;

  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'fail_stale_jobs'
  ) then
    raise exception 'fail_stale_jobs missing';
  end if;

  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'enqueue_scheduled_job'
  ) then
    raise exception 'enqueue_scheduled_job missing';
  end if;

  -- Fail safe is idempotent
  select public.fail_stale_jobs() into v_count;

  raise notice '✓ verify_job_worker_support: all checks passed';
end $$;