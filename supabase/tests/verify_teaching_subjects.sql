do $$
declare
  v_count int;
  v_perm_count int;
  v_subj_count int;
  v_assign_count int;
begin
  if to_regclass('public.subjects') is null then
    raise exception 'subjects missing';
  end if;
  if to_regclass('public.subject_grades') is null then
    raise exception 'subject_grades missing';
  end if;

  if not has_column_privilege('authenticated', 'public.subjects', 'id', 'select')
    or not has_column_privilege('authenticated', 'public.subjects', 'is_active', 'select') then
    raise exception 'Authenticated users are missing subject readiness check column grants';
  end if;

  for v_count in
    select count(*) from pg_tables
    where schemaname = 'public'
      and tablename in ('subjects','subject_grades')
      and rowsecurity = true
  loop
    if v_count < 2 then
      raise exception 'RLS missing on subject tables';
    end if;
  end loop;

  select count(*) into v_perm_count from public.permissions
  where code in (
    'teaching.subject.update','teaching.subject.deactivate',
    'teaching.allocation.substitute','teaching.workload.read_all'
  );
  if v_perm_count < 4 then
    raise exception 'Expected 4 teaching permissions, found %', v_perm_count;
  end if;

  select count(*) into v_subj_count from public.subjects;
  if v_subj_count < 10 then
    raise exception 'Expected >= 10 seeded subjects, found %', v_subj_count;
  end if;

  select count(*) into v_assign_count from public.subject_grades;
  if v_assign_count < 40 then
    raise exception 'Expected >= 40 grade-subject assignments, found %', v_assign_count;
  end if;

  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'teaching_list_subjects','teaching_get_subject',
      'teaching_list_grade_subject_matrix','teaching_get_curriculum_for_stream',
      'teaching_create_subject','teaching_update_subject',
      'teaching_set_subject_active','teaching_set_subject_grade',
      'teaching_copy_grade_subjects','teaching_suggest_subject_color'
    );
  if v_count < 10 then
    raise exception 'Expected 10 teaching RPCs, found %', v_count;
  end if;

  -- Deterministic color: same input → same output
  if public.teaching_suggest_subject_color('MAT') <> public.teaching_suggest_subject_color('MAT') then
    raise exception 'Color suggestion is not deterministic';
  end if;

  raise notice '✓ verify_teaching_subjects: all checks passed (% subjects, % assignments)',
    v_subj_count, v_assign_count;
end $$;