do $$
declare
  v_count int;
begin
  -- RPCs present
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'assessment_seed_exam_data',
      'assessment_register_exam_check',
      'assessment_eval_all_classes_assigned',
      'assessment_eval_all_subjects_configured',
      'assessment_eval_all_marks_submitted',
      'assessment_eval_all_marks_reviewed',
      'assessment_eval_no_zero_marks',
      'assessment_evaluate_exam_readiness',
      'assessment_transition_exam',
      'assessment_list_exam_streams',
      'assessment_list_eligible_markers',
      'assessment_list_eligible_reviewers',
      'assessment_assign_marker',
      'assessment_unassign_marker',
      'assessment_assign_reviewer'
    );
  if v_count < 15 then
    raise exception 'Expected 15 RPCs, found %', v_count;
  end if;

  -- assessment_update_exam should reject status patches
  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'assessment_update_exam'
      and pg_get_functiondef(p.oid) like '%Use assessment_transition_exam%'
  ) then
    raise exception 'assessment_update_exam does not reject status patches';
  end if;

  -- Evaluators registered exist for all 5 checks
  for v_count in
    select count(*) from public.assessment_exam_readiness_checks
    where evaluator_rpc in (
      'assessment_eval_all_classes_assigned',
      'assessment_eval_all_subjects_configured',
      'assessment_eval_all_marks_submitted',
      'assessment_eval_all_marks_reviewed',
      'assessment_eval_no_zero_marks'
    )
  loop
    if v_count < 5 then
      raise exception 'Expected 5 registered checks, found %', v_count;
    end if;
  end loop;

  raise notice '✓ verify_assessment_timeline_allocations: all checks passed';
end $$;