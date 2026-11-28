-- guardian-fixture.sql — Domain 2 Part 2.2 fixture.
-- Idempotent. Depends on people-fixture.sql.

do $$
declare
  v_admin           uuid;
  v_guardian_user   uuid;
  v_amara           uuid;
  v_brian           uuid;
  v_cynthia         uuid;
  v_mary            uuid;
  v_peter           uuid;
  v_jane            uuid;
begin
  select id into v_admin from auth.users where email = 'admin@springs.test';
  if v_admin is null then
    raise exception 'Run super-admin-fixture.sql first';
  end if;

  select id into v_amara   from public.students where full_name = 'Amara Njoroge';
  select id into v_brian   from public.students where full_name = 'Brian Omondi';
  select id into v_cynthia from public.students where full_name = 'Cynthia Wanjiku';

  -- guardians
  select id into v_mary from public.guardians where full_name = 'Mary Njoroge';
  if v_mary is null then
    v_mary := public.people_create_guardian(jsonb_build_object(
      'full_name', 'Mary Njoroge',
      'relationship_default', 'mother',
      'primary_phone', '+254 712 345 678',
      'email', 'mary@example.com',
      'address_line', '42 Kenyatta Road',
      'address_city', 'Nairobi',
      'address_county', 'Nairobi'
    ));
  end if;

  select id into v_peter from public.guardians where full_name = 'Peter Njoroge';
  if v_peter is null then
    v_peter := public.people_create_guardian(jsonb_build_object(
      'full_name', 'Peter Njoroge',
      'relationship_default', 'father',
      'primary_phone', '+254 722 111 222',
      'email', 'peter@example.com',
      'occupation', 'Engineer',
      'employer', 'Safaricom'
    ));
  end if;

  select id into v_jane from public.guardians where full_name = 'Jane Wanjiku';
  if v_jane is null then
    v_jane := public.people_create_guardian(jsonb_build_object(
      'full_name', 'Jane Wanjiku',
      'relationship_default', 'guardian',
      'primary_phone', '+254 733 222 333'
    ));
  end if;

  -- links: Amara ← Mary (primary), Peter; Brian ← Mary
  -- (Brian is Amara's half-sibling via Mary)
  if v_amara is not null and v_mary is not null and not exists (
    select 1 from public.student_guardians
    where student_id = v_amara and guardian_id = v_mary
  ) then
    perform public.people_link_guardian(
      v_amara, v_mary, 'mother', true, true, true, true, null
    );
  end if;
  if v_amara is not null and v_peter is not null and not exists (
    select 1 from public.student_guardians
    where student_id = v_amara and guardian_id = v_peter
  ) then
    perform public.people_link_guardian(
      v_amara, v_peter, 'father', false, true, true, true, null
    );
  end if;
  if v_brian is not null and v_mary is not null and not exists (
    select 1 from public.student_guardians
    where student_id = v_brian and guardian_id = v_mary
  ) then
    perform public.people_link_guardian(
      v_brian, v_mary, 'guardian', true, true, true, true,
      'Half-sibling of Amara'
    );
  end if;
  if v_cynthia is not null and v_jane is not null and not exists (
    select 1 from public.student_guardians
    where student_id = v_cynthia and guardian_id = v_jane
  ) then
    perform public.people_link_guardian(
      v_cynthia, v_jane, 'guardian', true, true, false, false,
      'Aunt — no legal custody, cannot pick up'
    );
  end if;

  -- guardian1@springs.test → linked to Mary (for guardian self-access tests)
  select id into v_guardian_user from auth.users where email = 'guardian1@springs.test';
  if v_guardian_user is null then
    v_guardian_user := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change,
      email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_guardian_user, 'authenticated', 'authenticated',
      'guardian1@springs.test', crypt('TestPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Mary Njoroge"}'::jsonb,
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_guardian_user, v_guardian_user, 'email',
      jsonb_build_object('sub', v_guardian_user::text, 'email', 'guardian1@springs.test'),
      now(), now(), now()
    );
    insert into public.identity_profiles (id, full_name)
    values (v_guardian_user, 'Mary Njoroge') on conflict (id) do nothing;
  end if;

  if v_mary is not null then
    update public.guardians set profile_id = v_guardian_user
    where id = v_mary and profile_id is null;
  end if;

  raise notice '✓ guardian-fixture: % guardians, % links',
    (select count(*) from public.guardians where deleted_at is null),
    (select count(*) from public.student_guardians);
end $$;