do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'assessment_generate_verification_code',
      'assessment_list_review_queue',
      'assessment_get_review_detail',
      'assessment_approve_subject',
      'assessment_return_subject',
      'assessment_waive_subject',
      'assessment_list_versions',
      'assessment_get_version_snapshot',
      'assessment_publish_exam',
      'assessment_reopen_exam'
    );
  if v_count < 10 then
    raise exception 'Expected 10 review/publish RPCs, found %', v_count;
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'report_card_instances'
      and column_name = 'version_id'
  ) then
    raise exception 'report_card_instances.version_id missing';
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'report_card_instances'
      and indexname = 'rci_version_uniq'
  ) then
    raise exception 'rci_version_uniq index missing';
  end if;

  -- Code generator format check
  if length(public.assessment_generate_verification_code()) <> 6 then
    raise exception 'verification code must be 6 characters';
  end if;

  raise notice '✓ verify_assessment_review_publish: all checks passed';
end $$;