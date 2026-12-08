-- assessment-fixture.sql — Domain 4 Part 4.1 fixture
-- Ensures exams exist for 2025 (past terms) and 2026 (current year).
-- Sets exam statuses to illustrate every state.

do $$
declare
  v_admin       uuid;
  v_term        record;
  v_exam        record;
  v_exam_id     uuid;
  v_term_2025_1 uuid;
  v_term_2025_2 uuid;
  v_term_2025_3 uuid;
  v_term_2026_1 uuid;
  v_term_2026_2 uuid;
  v_term_2026_3 uuid;
begin
  select id into v_admin from auth.users where email = 'admin@springs.test';
  if v_admin is null then
    raise exception 'Run super-admin-fixture first';
  end if;

  -- Locate terms
  select id into v_term_2025_1 from public.academic_terms
    where year_id = (select id from public.academic_years where name = 'Academic Year 2025')
      and sequence = 1 limit 1;
  select id into v_term_2025_2 from public.academic_terms
    where year_id = (select id from public.academic_years where name = 'Academic Year 2025')
      and sequence = 2 limit 1;
  select id into v_term_2025_3 from public.academic_terms
    where year_id = (select id from public.academic_years where name = 'Academic Year 2025')
      and sequence = 3 limit 1;
  select id into v_term_2026_1 from public.academic_terms
    where year_id = (select id from public.academic_years where name = 'Academic Year 2026')
      and sequence = 1 limit 1;
  select id into v_term_2026_2 from public.academic_terms
    where year_id = (select id from public.academic_years where name = 'Academic Year 2026')
      and sequence = 2 limit 1;
  select id into v_term_2026_3 from public.academic_terms
    where year_id = (select id from public.academic_years where name = 'Academic Year 2026')
      and sequence = 3 limit 1;

  -- Ensure exams exist (trigger may or may not have seeded them depending
  -- on whether the term was inserted after 0028 was applied)
  for v_term in
    select id, name, sequence, year_id,
           (select name from public.academic_years where id = year_id) as year_name
    from public.academic_terms
    where id in (v_term_2025_1, v_term_2025_2, v_term_2025_3,
                 v_term_2026_1, v_term_2026_2, v_term_2026_3)
  loop
    if v_term.id is null then continue; end if;

    -- Opener
    if not exists (select 1 from public.exams where term_id = v_term.id and sequence = 1) then
      insert into public.exams
        (term_id, year_id, name, exam_type, sequence, status, created_by,
         entry_open_at, entry_close_at, review_open_at, review_close_at)
      values (
        v_term.id, v_term.year_id,
        v_term.name || ' Opener', 'opener', 1, 'draft', v_admin,
        (select start_date + interval '3 days' from public.academic_terms where id = v_term.id)::timestamptz + time '08:00',
        (select start_date + interval '10 days' from public.academic_terms where id = v_term.id)::timestamptz + time '17:00',
        (select start_date + interval '11 days' from public.academic_terms where id = v_term.id)::timestamptz + time '08:00',
        (select start_date + interval '14 days' from public.academic_terms where id = v_term.id)::timestamptz + time '17:00'
      );
    end if;

    -- Midterm
    if not exists (select 1 from public.exams where term_id = v_term.id and sequence = 2) then
      insert into public.exams
        (term_id, year_id, name, exam_type, sequence, status, created_by)
      values (
        v_term.id, v_term.year_id,
        v_term.name || ' Midterm', 'midterm', 2, 'draft', v_admin
      );
    end if;

    -- End of term
    if not exists (select 1 from public.exams where term_id = v_term.id and sequence = 3) then
      insert into public.exams
        (term_id, year_id, name, exam_type, sequence, status, created_by)
      values (
        v_term.id, v_term.year_id,
        v_term.name || case when v_term.sequence = 3 then ' End of Year' else ' End of Term' end,
        case when v_term.sequence = 3 then 'end_of_year' else 'end_of_term' end,
        3, 'draft', v_admin
      );
    end if;
  end loop;

  -- Set representative statuses for testing
  -- 2025 exams → published (historical)
  update public.exams
  set status = 'published'
  where term_id in (v_term_2025_1, v_term_2025_2, v_term_2025_3);

  -- Create a sample exam_version for each 2025 published exam
  for v_exam in
    select id, name from public.exams
    where term_id in (v_term_2025_1, v_term_2025_2, v_term_2025_3)
      and status = 'published'
  loop
    if not exists (select 1 from public.exam_versions where exam_id = v_exam.id) then
      insert into public.exam_versions (exam_id, version_number, published_by, notes)
      values (v_exam.id, 1, v_admin, 'Fixture — historical published exam')
      returning id into v_exam_id;

      update public.exams set current_version_id = v_exam_id where id = v_exam.id;
    end if;
  end loop;

  -- 2026 Term 1 Opener → entry_open with window covering today
  update public.exams
  set status = 'entry_open',
      entry_open_at = now() - interval '3 days',
      entry_close_at = now() + interval '4 days',
      review_open_at = now() + interval '5 days',
      review_close_at = now() + interval '8 days'
  where term_id = v_term_2026_1 and sequence = 1;

  -- 2026 Term 1 Midterm → scheduled (future)
  update public.exams
  set status = 'scheduled',
      entry_open_at = now() + interval '30 days',
      entry_close_at = now() + interval '37 days'
  where term_id = v_term_2026_1 and sequence = 2;

  -- 2026 Term 1 End of Term → draft
  update public.exams
  set status = 'draft'
  where term_id = v_term_2026_1 and sequence = 3;

  -- 2026 Term 2 exams stay draft (default)
  -- 2026 Term 3 End of Year → scheduled far future
  update public.exams
  set status = 'scheduled',
      entry_open_at = now() + interval '200 days',
      entry_close_at = now() + interval '210 days'
  where term_id = v_term_2026_3 and sequence = 3;

  -- Set 2026 Term 1 as current term (if not already)
  update public.academic_terms set is_current = false where is_current = true;
  update public.academic_terms set is_current = true where id = v_term_2026_1;
  update public.academic_years set is_current = false where is_current = true;
  update public.academic_years set is_current = true
    where id = (select year_id from public.academic_terms where id = v_term_2026_1);

  raise notice '✓ assessment-fixture: % exams created across % terms',
    (select count(*) from public.exams),
    (select count(distinct term_id) from public.exams);
end $$;