-- super-admin-fixture.sql — ensures a working super_admin dev login.
-- Idempotent. NEVER apply to production.
--
-- Run via:
--   supabase db execute --file supabase/seed/super-admin-fixture.sql
-- Or append to supabase/seed.sql so `supabase db reset` includes it.
--
-- Resilient to whether Phase D created public.profiles or left user
-- metadata in auth.users.raw_user_meta_data only.

do $$
declare
  v_user_id  uuid;
  v_role_id  uuid;
  v_email    text := 'admin@springs.test';
  v_password text := 'TestPass123!';
  v_has_profiles boolean;
begin
  select id into v_role_id from public.roles where code = 'super_admin';
  if v_role_id is null then
    raise exception 'super_admin role missing — run migrations 0001–0013 first';
  end if;

  select to_regclass('public.profiles') is not null into v_has_profiles;

  select id into v_user_id from auth.users where email = v_email;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Super Admin"}'::jsonb,
      now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      v_user_id,
      'email',
      jsonb_build_object('sub', v_user_id::text, 'email', v_email),
      now(), now(), now()
    );
  end if;

  -- Profile row only if the foundation has one; otherwise ensure metadata
  if v_has_profiles then
    execute format(
      'insert into public.profiles (id, full_name) values (%L, %L) on conflict (id) do nothing',
      v_user_id, 'Super Admin'
    );
    raise notice 'Wrote to public.profiles';
  else
    update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
      || jsonb_build_object('full_name', 'Super Admin')
    where id = v_user_id;
    raise notice 'public.profiles absent; ensured raw_user_meta_data.full_name';
  end if;

  insert into public.user_roles (user_id, role_id)
  values (v_user_id, v_role_id)
  on conflict (user_id, role_id) where revoked_at is null do nothing;

  raise notice '✓ super_admin ready: % / % (id %)', v_email, v_password, v_user_id;
end $$;