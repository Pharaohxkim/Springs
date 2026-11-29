do $$
declare
  v_admin         uuid;
  v_teacher       uuid;
  v_librarian     uuid;
  v_staff_role    uuid;
  v_ct_role       uuid;
  v_deputy_role   uuid;
  v_deputy_user   uuid;
  v_staff_id      uuid;
begin
  select id into v_admin from auth.users where email = 'admin@springs.test';
  select id into v_teacher from auth.users where email = 'teacher1@springs.test';
  select id into v_staff_role from public.roles where code = 'staff';
  select id into v_ct_role from public.roles where code = 'class_teacher';
  select id into v_deputy_role from public.roles where code = 'deputy';

  if v_admin is null or v_teacher is null then
    raise exception 'Run admin + academic fixture first';
  end if;

  -- 1. Admin as staff (position: Administrator)
  if not exists (select 1 from public.staff_records where profile_id = v_admin) then
    perform public.people_create_staff(jsonb_build_object(
      'profile_id', v_admin,
      'full_name', 'Super Admin',
      'position', 'Administrator',
      'department', 'Administration',
      'employment_type', 'permanent',
      'date_hired', '2020-01-06',
      'gender', 'unspecified',
      'phone', '+254 700 000 001',
      'email', 'admin@springs.test',
      'qualifications', 'Systems administration'
    ));
  end if;

  -- 2. Class teacher as staff (with TSC etc)
  if not exists (select 1 from public.staff_records where profile_id = v_teacher) then
    perform public.people_create_staff(jsonb_build_object(
      'profile_id', v_teacher,
      'full_name', 'Test Class Teacher',
      'position', 'Class Teacher',
      'department', 'Teaching',
      'employment_type', 'permanent',
      'date_hired', '2022-01-10',
      'tsc_number', 'TSC/2022/12345',
      'national_id', '12345678',
      'kra_pin', 'A123456789Z',
      'nssf_number', 'NSSF-2022-12345',
      'nhif_number', 'NHIF-2022-67890',
      'date_of_birth', '1990-05-15',
      'gender', 'female',
      'phone', '+254 720 111 111',
      'email', 'teacher1@springs.test',
      'emergency_contact_name', 'Jane Doe',
      'emergency_contact_phone', '+254 721 222 222',
      'qualifications', 'B.Ed, University of Nairobi'
    ));
  end if;

  -- 3. Librarian user (staff role, sub_role librarian)
  select id into v_librarian from auth.users where email = 'librarian1@springs.test';
  if v_librarian is null then
    v_librarian := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change,
      email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_librarian, 'authenticated', 'authenticated',
      'librarian1@springs.test', crypt('TestPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test Librarian"}'::jsonb,
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_librarian, v_librarian, 'email',
      jsonb_build_object('sub', v_librarian::text, 'email', 'librarian1@springs.test'),
      now(), now(), now()
    );
    insert into public.identity_profiles (id, full_name)
    values (v_librarian, 'Test Librarian') on conflict (id) do nothing;
  end if;

  insert into public.user_roles (user_id, role_id, sub_role, granted_by)
  values (v_librarian, v_staff_role, 'librarian', v_admin)
  on conflict (user_id, role_id) where revoked_at is null do nothing;

  if not exists (select 1 from public.staff_records where profile_id = v_librarian) then
    perform public.people_create_staff(jsonb_build_object(
      'profile_id', v_librarian,
      'full_name', 'Test Librarian',
      'position', 'Librarian',
      'department', 'Library',
      'employment_type', 'contract',
      'date_hired', '2024-09-01',
      'gender', 'male',
      'phone', '+254 733 444 444',
      'email', 'librarian1@springs.test'
    ));
  end if;

  -- 4. Deactivated deputy — for testing reactivate flow
  select id into v_deputy_user from auth.users where email = 'deputy1@springs.test';
  if v_deputy_user is null then
    v_deputy_user := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change,
      email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_deputy_user, 'authenticated', 'authenticated',
      'deputy1@springs.test', crypt('TestPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Test Deputy (Exited)"}'::jsonb,
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_deputy_user, v_deputy_user, 'email',
      jsonb_build_object('sub', v_deputy_user::text, 'email', 'deputy1@springs.test'),
      now(), now(), now()
    );
    insert into public.identity_profiles (id, full_name)
    values (v_deputy_user, 'Test Deputy (Exited)') on conflict (id) do nothing;
  end if;

  insert into public.user_roles (user_id, role_id, granted_by)
  values (v_deputy_user, v_deputy_role, v_admin)
  on conflict (user_id, role_id) where revoked_at is null do nothing;

  if not exists (select 1 from public.staff_records where profile_id = v_deputy_user) then
    v_staff_id := public.people_create_staff(jsonb_build_object(
      'profile_id', v_deputy_user,
      'full_name', 'Test Deputy (Exited)',
      'position', 'Deputy Principal',
      'department', 'Administration',
      'employment_type', 'permanent',
      'date_hired', '2021-01-10',
      'gender', 'male',
      'phone', '+254 744 555 555',
      'email', 'deputy1@springs.test'
    ));
    -- Deactivate to test reactivation flow
    perform public.people_deactivate_staff(
      v_staff_id,
      'End of contract — took position elsewhere (test fixture)'
    );
  end if;

  raise notice '✓ staff-fixture: % records, % active',
    (select count(*) from public.staff_records),
    (select count(*) from public.staff_records where is_active = true);
end $$;