-- academic-fixture.sql — dev/test fixture for Domain 1 walkthrough.
-- Idempotent. NEVER apply to production.
-- Run after migrations 0001–0014 and after super-admin-fixture.sql.
--
-- Creates:
--   • Academic Year 2025 (start 2025-01-06, end 2025-12-05)
--   • First/Second/Third Term with concrete dates
--   • Sets 2025 current and First Term current (requires readiness check pass)
--   • Grade 1 A/B, Grade 2 A, Grade 3 A streams
--   • A test class teacher account (teacher1@springs.test / TestPass123!)
--     with the class_teacher role, assigned to all four streams
--   • A public holiday (Labour Day 2025-05-01) and a staff meeting 2025-02-10
--
-- Note: sets First Term current only if readiness passes. If you want to
-- test the readiness failure path first, comment out the SET CURRENT block
-- and create streams without class teachers.

do $$
declare
  v_admin      uuid;
  v_teacher    uuid;
  v_ct_role    uuid;
  v_year_id    uuid;
  v_term_ids   uuid[];
  v_grade_1    uuid;
  v_grade_2    uuid;
  v_grade_3    uuid;
  v_stream_ids uuid[];
  v_holiday_type uuid;
  v_staff_type uuid;
  v_eval       jsonb;
begin
  select id into v_admin from auth.users where email = 'admin@springs.test';
  if v_admin is null then
    raise exception 'Run super-admin-fixture.sql first (admin@springs.test missing)';
  end if;

  select id into v_ct_role from public.roles where code = 'class_teacher';

  -- ---- Teacher account --------------------------------------------------
  select id into v_teacher from auth.users where email = 'teacher1@springs.test';

  if v_teacher is null then
    v_teacher := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_teacher, 'authenticated', 'authenticated',
      'teacher1@springs.test', crypt('TestPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test Class Teacher"}'::jsonb,
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_teacher, v_teacher, 'email',
      jsonb_build_object('sub', v_teacher::text, 'email', 'teacher1@springs.test'),
      now(), now(), now()
    );
  end if;

  insert into public.identity_profiles (id, full_name)
  values (v_teacher, 'Test Class Teacher')
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role_id, granted_by)
  values (v_teacher, v_ct_role, v_admin)
  on conflict (user_id, role_id) where revoked_at is null do nothing;

  -- ---- Year 2025 --------------------------------------------------------
  select id into v_year_id from public.academic_years where name = 'Academic Year 2025';

  if v_year_id is null then
    v_year_id := public.academic_create_year(
      'Academic Year 2025',
      '2025-01-06',
      '2025-12-05',
      true,
      'Dev fixture — created automatically'
    );
  end if;

  -- Set concrete term dates (they may be placeholders from auto_terms)
  update public.academic_terms
  set start_date = '2025-01-06', end_date = '2025-04-11'
  where year_id = v_year_id and sequence = 1;
  update public.academic_terms
  set start_date = '2025-05-05', end_date = '2025-08-08'
  where year_id = v_year_id and sequence = 2;
  update public.academic_terms
  set start_date = '2025-09-01', end_date = '2026-01-16'   -- crosses year boundary
  where year_id = v_year_id and sequence = 3;

  select array_agg(id order by sequence) into v_term_ids
  from public.academic_terms where year_id = v_year_id;

  -- ---- Streams ----------------------------------------------------------
  select id into v_grade_1 from public.academic_grades where name = 'Grade 1';
  select id into v_grade_2 from public.academic_grades where name = 'Grade 2';
  select id into v_grade_3 from public.academic_grades where name = 'Grade 3';

  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_id and grade_id = v_grade_1 and name = 'Grade 1 · A') then
    perform public.academic_create_stream(v_year_id, v_grade_1, 'Grade 1 · A', 30, v_teacher);
  end if;
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_id and grade_id = v_grade_1 and name = 'Grade 1 · B') then
    perform public.academic_create_stream(v_year_id, v_grade_1, 'Grade 1 · B', 30, v_teacher);
  end if;
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_id and grade_id = v_grade_2 and name = 'Grade 2 · A') then
    perform public.academic_create_stream(v_year_id, v_grade_2, 'Grade 2 · A', 30, v_teacher);
  end if;
  if not exists (select 1 from public.academic_streams
                 where year_id = v_year_id and grade_id = v_grade_3 and name = 'Grade 3 · A') then
    perform public.academic_create_stream(v_year_id, v_grade_3, 'Grade 3 · A', 30, v_teacher);
  end if;

  -- ---- Calendar events --------------------------------------------------
  select id into v_holiday_type from public.academic_calendar_event_types
  where code = 'public_holiday';
  select id into v_staff_type from public.academic_calendar_event_types
  where code = 'staff_meeting';

  if not exists (select 1 from public.academic_calendar_events
                 where year_id = v_year_id and title = 'Labour Day') then
    perform public.academic_create_calendar_event(
      v_year_id, v_holiday_type, 'Labour Day',
      '2025-05-01', '2025-05-01',
      true, null, null, null, null, 'all', 'Public holiday'
    );
  end if;

  if not exists (select 1 from public.academic_calendar_events
                 where year_id = v_year_id and title = 'Staff planning meeting') then
    perform public.academic_create_calendar_event(
      v_year_id, v_staff_type, 'Staff planning meeting',
      '2025-02-10', '2025-02-10',
      false, '09:00', '11:00', null, null, 'staff', 'Term 1 kickoff'
    );
  end if;

  -- ---- Readiness: prove open-phase check works -------------------------
  v_eval := public.academic_evaluate_term_checks(v_term_ids[1], 'open');
  raise notice 'Open-phase readiness for First Term: %',
    jsonb_pretty(v_eval);

  if (v_eval->>'all_blocking_pass')::boolean then
    update public.academic_years set is_current = true where id = v_year_id;
    update public.academic_terms set is_current = true where id = v_term_ids[1];
    raise notice '✓ Set 2025 current and First Term current';
  else
    raise notice '⚠ Readiness failed — First Term NOT set current. Fix and re-run.';
  end if;

  raise notice '✓ academic-fixture: ready (year % term % teacher %)',
    v_year_id, v_term_ids[1], v_teacher;
end $$;