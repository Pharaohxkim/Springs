do $$
declare
  v_count int;
begin
  select count(*) into v_count
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('claim_job', 'retry_job');
  if v_count != 2 then
    raise exception 'Expected claim_job + retry_job, found %', v_count;
  end if;

  -- Authenticated must not be able to call these
  if has_function_privilege('authenticated', 'public.claim_job(uuid)'::regprocedure, 'execute') then
    raise exception 'claim_job should not be callable by authenticated';
  end if;
  if has_function_privilege('authenticated', 'public.retry_job(uuid,text,integer)'::regprocedure, 'execute') then
    raise exception 'retry_job should not be callable by authenticated';
  end if;

  raise notice '✓ verify_job_rpcs: all checks passed';
end $$;