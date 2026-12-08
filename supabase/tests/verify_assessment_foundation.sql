do $$
declare
  v_count int;
  v_perm_count int;
  v_scale_count int;
  v_band_count int;
  v_settings int;
  v_check_count int;
begin
  -- Tables
  for v_count in
    select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'grade_scales','grade_scale_bands','assessment_settings',
        'exams','exam_versions','exam_streams','exam_subjects',
        'exam_subject_status','marks','exam_reviews','exam_snapshots',
        'exam_comments','exam_audit_batches','report_card_instances',
        'assessment_exam_readiness_checks'
      )
  loop
    if v_count < 15 then
      raise exception 'Expected 15 assessment tables, found %', v_count;
    end if;
  end loop;

  -- RLS on all
  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename in (
        'grade_scales','grade_scale_bands','assessment_settings',
        'exams','exam_versions','exam_streams','exam_subjects',
        'exam_subject_status','marks','exam_reviews','exam_snapshots',
        'exam_comments','exam_audit_batches','report_card_instances',
        'assessment_exam_readiness_checks'
      )
      and rowsecurity = true
  loop
    if v_count < 15 then
      raise exception 'RLS missing on % assessment tables', 15 - v_count;
    end if;
  end loop;

  -- Permissions
  select count(*) into v_perm_count from public.permissions
  where code in (
    'assessment.exam.reopen_window','assessment.exam.assign_markers',
    'assessment.exam.assign_reviewers','assessment.exam.comment.write',
    'assessment.exam.comment.principal','assessment.exam.audit.read',
    'assessment.exam.export','assessment.grade_scale.manage',
    'assessment.exam.deactivate'
  );
  if v_perm_count < 9 then
    raise exception 'Expected 9 new permissions, found %', v_perm_count;
  end if;

  -- Grade scales
  select count(*) into v_scale_count from public.grade_scales;
  if v_scale_count < 2 then
    raise exception 'Expected >= 2 grade scales, found %', v_scale_count;
  end if;

  select count(*) into v_band_count from public.grade_scale_bands;
  if v_band_count < 20 then
    raise exception 'Expected >= 20 bands (12 + 8), found %', v_band_count;
  end if;

  -- Default scale
  if (select count(*) from public.grade_scales where is_default = true) <> 1 then
    raise exception 'Must have exactly one default grade scale';
  end if;

  -- Settings singleton
  select count(*) into v_settings from public.assessment_settings where id = 1;
  if v_settings <> 1 then
    raise exception 'assessment_settings singleton missing';
  end if;

  -- Readiness checks seeded
  select count(*) into v_check_count from public.assessment_exam_readiness_checks;
  if v_check_count < 5 then
    raise exception 'Expected >= 5 readiness checks, found %', v_check_count;
  end if;

  -- Trigger exists
  if not exists (
    select 1 from pg_trigger
    where tgname = 'assessment_seed_exams_on_term_insert'
      and tgrelid = 'public.academic_terms'::regclass
  ) then
    raise exception 'assessment_seed_exams_on_term_insert trigger missing';
  end if;

  -- RPCs present
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'assessment_get_current_exam','assessment_list_grade_scales',
      'assessment_get_grade_scale','assessment_create_grade_scale',
      'assessment_update_grade_scale','assessment_set_default_grade_scale',
      'assessment_get_settings','assessment_update_settings',
      'assessment_list_exams','assessment_get_exam',
      'assessment_create_exam','assessment_update_exam',
      'assessment_deactivate_exam','assessment_reactivate_exam',
      'assessment_seed_exams_for_term'
    );
  if v_count < 15 then
    raise exception 'Expected 15 assessment RPCs, found %', v_count;
  end if;

  raise notice '✓ verify_assessment_foundation: all checks passed (% scales, % bands, % readiness checks)',
    v_scale_count, v_band_count, v_check_count;
end $$;