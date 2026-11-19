-- Development seed. Applied by `supabase db reset` in local and CI only.
-- Real fixtures for testing arrive in Phase C (test users, roles, etc.).
-- Intentionally empty for now.

-- Local / CI seed only. Runs after migrations on `supabase db reset`.
-- Production applies migrations only, not this file.
-- Real test users (per A6 §T-series) arrive in Phase D.

-- Intentionally minimal; foundation_school is seeded by migration 0001.

-- Local / CI seed. Applied only by `supabase db reset`.
-- Production applies migrations only, never this file.

-- Test super admin — password: TestPass123!
-- Email: admin@springs.test
do $$
declare
  v_user_id uuid := '00000000-0000-0000-0000-000000000001';
begin
  if not exists (select 1 from auth.users where id = v_user_id) then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user_id,
      'authenticated', 'authenticated',
      'admin@springs.test',
      crypt('TestPass123!', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', 'Test Admin'),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_user_id,
      jsonb_build_object('sub', v_user_id, 'email', 'admin@springs.test'),
      'email', now(), now(), now()
    );

    insert into public.user_roles (user_id, role_id, granted_by)
    select v_user_id, id, null from public.roles where code = 'super_admin';
  end if;
end $$;