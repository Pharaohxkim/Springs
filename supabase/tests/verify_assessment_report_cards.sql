do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'assessment_enqueue_report_card_render',
      'assessment_get_my_student_id',
      'assessment_get_my_children',
      'assessment_list_student_exams',
      'assessment_get_student_exam_results',
      'assessment_verify_report_card',
      'assessment_get_report_card_url'
    );
  if v_count < 7 then
    raise exception 'Expected 7 report-card RPCs, found %', v_count;
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname = 'assessment_report_card_auto_render'
      and tgrelid = 'public.report_card_instances'::regclass
  ) then
    raise exception 'assessment_report_card_auto_render trigger missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'report_cards_read'
  ) then
    raise exception 'report_cards_read storage policy missing';
  end if;

  raise notice '✓ verify_assessment_report_cards: all checks passed';
end $$;