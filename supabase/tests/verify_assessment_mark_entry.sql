do $$
declare
  v_count int;
begin
  -- RPCs exist
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'assessment_compute_grade',
      'assessment_update_exam_subject_config',
      'assessment_list_entries',
      'assessment_get_entry_data',
      'assessment_save_marks_batch',
      'assessment_submit_subject'
    );
  if v_count < 6 then
    raise exception 'Expected 6 mark-entry RPCs, found %', v_count;
  end if;

  -- Unique index on exam_audit_batches
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'exam_audit_batches'
      and indexname = 'eab_session_uniq'
  ) then
    raise exception 'eab_session_uniq index missing';
  end if;

  -- Grade compute against the seeded 8-4-4 scale
  if (
    select (public.assessment_compute_grade(
      (select id from public.grade_scales where name = 'Kenya 8-4-4'),
      85
    ))->>'grade'
  ) <> 'A' then
    raise exception '8-4-4 compute failed for 85%%';
  end if;

  if (
    select (public.assessment_compute_grade(
      (select id from public.grade_scales where name = 'Kenya 8-4-4'),
      45
    ))->>'grade'
  ) <> 'C-' then
    raise exception '8-4-4 compute failed for 45%%';
  end if;

  if (
    select (public.assessment_compute_grade(
      (select id from public.grade_scales where name = 'CBC 2025'),
      92
    ))->>'grade'
  ) <> 'EE1' then
    raise exception 'CBC compute failed for 92%%';
  end if;

  raise notice '✓ verify_assessment_mark_entry: all checks passed';
end $$;