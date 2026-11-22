-- people-fixture.sql — Domain 2 Part 2.1 dev/test fixture.
-- Idempotent. Never apply to production.
-- Depends on: super-admin-fixture + academic-fixture.

do $$
declare
  v_admin         uuid;
  v_teacher       uuid;
  v_student_user  uuid;
  v_year_id       uuid;
  v_g1a           uuid;
  v_g1b           uuid;
  v_g2a           uuid;
  v_g3a           uuid;
  v_sid           uuid;
begin
  select id into v_admin   from auth.users where email = 'admin@springs.test';
  select id into v_teacher from auth.users where email = 'teacher1@springs.test';
  if v_admin is null or v_teacher is null then
    raise exception 'Run super-admin-fixture and academic-fixture first';
  end if;

  select id into v_year_id from public.academic_years where name = 'Academic Year 2025';
  select id into v_g1a from public.academic_streams
    where year_id = v_year_id and name = 'Grade 1 · A';
  select id into v_g1b from public.academic_streams
    where year_id = v_year_id and name = 'Grade 1 · B';
  select id into v_g2a from public.academic_streams
    where year_id = v_year_id and name = 'Grade 2 · A';
  select id into v_g3a from public.academic_streams
    where year_id = v_year_id and name = 'Grade 3 · A';

  if v_g1a is null then
    raise exception 'Streams missing — run academic-fixture first';
  end if;

  -- 8 students across 4 streams (2 per stream)
  -- Using create RPC so admission numbers allocate from the sequence.

  -- Grade 1 · A
  if not exists (select 1 from public.students where full_name = 'Amara Njoroge') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Amara', 'last_name', 'Njoroge',
      'date_of_birth', '2018-01-12', 'gender', 'female',
      'stream_id', v_g1a, 'medical_alert', true,
      'medical_notes', 'Peanut allergy. Asthma inhaler in school bag.'
    ));
  end if;
  if not exists (select 1 from public.students where full_name = 'Brian Omondi') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Brian', 'last_name', 'Omondi',
      'date_of_birth', '2018-03-15', 'gender', 'male',
      'stream_id', v_g1a
    ));
  end if;

  -- Grade 1 · B
  if not exists (select 1 from public.students where full_name = 'Cynthia Wanjiku') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Cynthia', 'last_name', 'Wanjiku',
      'date_of_birth', '2018-07-22', 'gender', 'female',
      'stream_id', v_g1b
    ));
  end if;
  if not exists (select 1 from public.students where full_name = 'David Mwangi') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'David', 'last_name', 'Mwangi',
      'date_of_birth', '2018-11-08', 'gender', 'male',
      'stream_id', v_g1b
    ));
  end if;

  -- Grade 2 · A
  if not exists (select 1 from public.students where full_name = 'Esther Kipchoge') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Esther', 'last_name', 'Kipchoge',
      'date_of_birth', '2017-04-03', 'gender', 'female',
      'stream_id', v_g2a
    ));
  end if;
  if not exists (select 1 from public.students where full_name = 'Fred Otieno') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Fred', 'last_name', 'Otieno',
      'date_of_birth', '2017-06-19', 'gender', 'male',
      'stream_id', v_g2a
    ));
  end if;

  -- Grade 3 · A — one with a mid-year transfer history
  if not exists (select 1 from public.students where full_name = 'Grace Achieng') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Grace', 'last_name', 'Achieng',
      'date_of_birth', '2016-09-30', 'gender', 'female',
      'stream_id', v_g1a   -- start in Grade 1 A
    ));
    -- now transfer to Grade 3 A (simulating a mid-year promotion)
    perform public.people_transfer_student(
      v_sid, v_g3a, current_date - 30, 'Promoted on academic merit'
    );
  end if;
  if not exists (select 1 from public.students where full_name = 'Henry Mutua') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Henry', 'last_name', 'Mutua',
      'date_of_birth', '2016-12-12', 'gender', 'male',
      'stream_id', v_g3a
    ));
  end if;

  -- One exited student for alumni testing
  if not exists (select 1 from public.students where full_name = 'Isaac Kamau') then
    v_sid := public.people_create_student(jsonb_build_object(
      'first_name', 'Isaac', 'last_name', 'Kamau',
      'date_of_birth', '2012-02-14', 'gender', 'male',
      'stream_id', v_g3a
    ));
    perform public.people_change_student_status(
      v_sid, 'graduated', current_date - 90, 'Completed Grade 9'
    );
  end if;

  -- student1@springs.test — linked to a new student record via profile_id
  select id into v_student_user from auth.users where email = 'student1@springs.test';
  if v_student_user is null then
    v_student_user := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change,
      email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_student_user, 'authenticated', 'authenticated',
      'student1@springs.test', crypt('TestPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test Student"}'::jsonb,
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_student_user, v_student_user, 'email',
      jsonb_build_object('sub', v_student_user::text, 'email', 'student1@springs.test'),
      now(), now(), now()
    );
    insert into public.identity_profiles (id, full_name)
    values (v_student_user, 'Test Student') on conflict (id) do nothing;
  end if;

  if not exists (select 1 from public.students where profile_id = v_student_user) then
    declare
      v_new_sid uuid;
    begin
      v_new_sid := public.people_create_student(jsonb_build_object(
        'first_name', 'Test', 'last_name', 'Student',
        'date_of_birth', '2017-01-01', 'gender', 'female',
        'stream_id', v_g3a
      ));
      update public.students set profile_id = v_student_user where id = v_new_sid;
    end;
  end if;

  raise notice '✓ people-fixture: % students', (select count(*) from public.students);
end $$;