do $$
declare
  v_admin      uuid;
  v_year_2025  uuid;
  v_year_2026  uuid;
  v_g2         uuid;
  v_g3         uuid;
  v_g4         uuid;
  v_g9         uuid;
  v_g10        uuid;
  v_grade9_sid uuid;
begin
  select id into v_admin from auth.users where email = 'admin@springs.test';
  if v_admin is null then raise exception 'Run admin fixture first'; end if;

  select id into v_year_2025 from public.academic_years where name = 'Academic Year 2025';
  if v_year_2025 is null then raise exception 'Run academic fixture first'; end if;

  -- Ensure 2026 year exists
  select id into v_year_2026 from public.academic_years where name = 'Academic Year 2026';
  if v_year_2026 is null then
    v_year_2026 := public.academic_create_year(
      'Academic Year 2026',
      '2026-01-05',
      '2026-12-04',
      true,
      'Fixture year for promotion testing'
    );
  end if;

  -- Set term dates so the year doesn't look malformed
  update public.academic_terms
  set start_date = '2026-01-05', end_date = '2026-04-10'
  where year_id = v_year_2026 and sequence = 1;
  update public.academic_terms
  set start_date = '2026-05-04', end_date = '2026-08-07'
  where year_id = v_year_2026 and sequence = 2;
  update public.academic_terms
  set start_date = '2026-08-31', end_date = '2026-12-04'
  where year_id = v_year_2026 and sequence = 3;

  -- Grades
  select id into v_g2  from public.academic_grades where name = 'Grade 2';
  select id into v_g3  from public.academic_grades where name = 'Grade 3';
  select id into v_g4  from public.academic_grades where name = 'Grade 4';
  select id into v_g9  from public.academic_grades where name = 'Grade 9';
  select id into v_g10 from public.academic_grades where name = 'Grade 10'; -- won't exist (max is Grade 9)

  -- 2026 streams needed to receive promotions
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_2026 and grade_id = v_g2 and name = 'Grade 2 · A') then
    perform public.academic_create_stream(v_year_2026, v_g2, 'Grade 2 · A', 30, null);
  end if;
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_2026 and grade_id = v_g2 and name = 'Grade 2 · B') then
    perform public.academic_create_stream(v_year_2026, v_g2, 'Grade 2 · B', 30, null);
  end if;
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_2026 and grade_id = v_g3 and name = 'Grade 3 · A') then
    perform public.academic_create_stream(v_year_2026, v_g3, 'Grade 3 · A', 30, null);
  end if;
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_2026 and grade_id = v_g4 and name = 'Grade 4 · A') then
    perform public.academic_create_stream(v_year_2026, v_g4, 'Grade 4 · A', 30, null);
  end if;

  -- Grade 9 · A stream in 2025 with a student (to test graduate path)
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_2025 and grade_id = v_g9 and name = 'Grade 9 · A') then
    perform public.academic_create_stream(v_year_2025, v_g9, 'Grade 9 · A', 30, null);
  end if;

  select id into v_grade9_sid from public.academic_streams
  where year_id = v_year_2025 and name = 'Grade 9 · A' limit 1;

  if v_grade9_sid is not null and not exists (
    select 1 from public.students where full_name = 'Zara Otieno'
  ) then
    perform public.people_create_student(jsonb_build_object(
      'first_name', 'Zara', 'last_name', 'Otieno',
      'date_of_birth', '2011-03-20', 'gender', 'female',
      'stream_id', v_grade9_sid
    ));
  end if;

  raise notice '✓ promotion-fixture: 2026 year ready, % streams, % candidates',
    (select count(*) from public.academic_streams where year_id = v_year_2026),
    (select count(*) from public.students s
     join public.student_stream_history h on h.student_id = s.id
     join public.academic_streams st on st.id = h.stream_id
     where st.year_id = v_year_2025 and h.ended_on is null);
end $$;