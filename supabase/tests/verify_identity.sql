-- verify_identity.sql — Domain 0 structural + invariant checks.
-- Raises on failure. A silent pass means Domain 0 is intact.

do $$
declare
  v_count int;
  v_bursar_confirm int;
  v_super_admin_count int;
  v_profile_count int;
begin
  -- 1. Tables present
  if to_regclass('public.school_profile') is null then
    raise exception 'school_profile missing';
  end if;
  if to_regclass('public.invitations') is null then
    raise exception 'invitations missing';
  end if;
  if to_regclass('public.identity_profiles') is null then
    raise exception 'identity_profiles missing';
  end if;

  -- 2. Additive columns
  if not exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='user_roles' and column_name='sub_role') then
    raise exception 'user_roles.sub_role missing';
  end if;
  if not exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='identity_profiles' and column_name='disabled_at') then
    raise exception 'identity_profiles.disabled_at missing';
  end if;
  if not exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='identity_profiles' and column_name='disabled_by') then
    raise exception 'identity_profiles.disabled_by missing';
  end if;

  -- 3. RLS enabled
  if not exists (select 1 from pg_tables
    where schemaname='public' and tablename='school_profile' and rowsecurity = true) then
    raise exception 'RLS not enabled on school_profile';
  end if;
  if not exists (select 1 from pg_tables
    where schemaname='public' and tablename='invitations' and rowsecurity = true) then
    raise exception 'RLS not enabled on invitations';
  end if;
  if not exists (select 1 from pg_tables
    where schemaname='public' and tablename='identity_profiles' and rowsecurity = true) then
    raise exception 'RLS not enabled on identity_profiles';
  end if;
  if not has_table_privilege('authenticated', 'public.school_profile', 'select') then
    raise exception 'Authenticated users are missing school profile read grant';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'school_profile'
      and policyname = 'school_profile_read'
  ) then
    raise exception 'school_profile_read policy missing';
  end if;

  -- 4. RPCs present
  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'identity_list_users','identity_get_user','identity_update_user',
      'identity_disable_user','identity_enable_user','identity_assign_role',
      'identity_list_roles','identity_get_role','identity_create_role',
      'identity_update_role','identity_delete_role','identity_list_permissions',
      'identity_update_school_profile','identity_invite_user',
      'identity_list_invitations','identity_cancel_invitation',
      'identity_list_audit','identity_impersonate_preview'
    );
  if v_count < 18 then
    raise exception 'Expected 18 identity RPCs, found %', v_count;
  end if;

  -- 5. Singleton school profile
  select count(*) into v_profile_count from public.school_profile;
  if v_profile_count <> 1 then
    raise exception 'school_profile must have exactly 1 row, found %', v_profile_count;
  end if;
  if not exists (select 1 from public.school_profile where id = 1) then
    raise exception 'school_profile id must be 1';
  end if;

  -- 6. D-24: bursar must NOT hold finance.payment.confirm
  select count(*) into v_bursar_confirm
  from public.role_permissions rp
  join public.roles r on r.id = rp.role_id
  where r.code = 'bursar' and rp.permission_code = 'finance.payment.confirm';
  if v_bursar_confirm <> 0 then
    raise exception 'D-24 violated: bursar holds finance.payment.confirm';
  end if;

  -- 7. super_admin exists and is system
  select count(*) into v_super_admin_count from public.roles
  where code = 'super_admin' and is_system = true;
  if v_super_admin_count <> 1 then
    raise exception 'super_admin system role missing';
  end if;

  -- 8. on_auth_user_created trigger exists
  if not exists (
    select 1 from pg_trigger
    where tgname = 'on_auth_user_created'
      and tgrelid = 'auth.users'::regclass
  ) then
    raise exception 'on_auth_user_created trigger missing on auth.users';
  end if;

  -- 9. Every auth user has an identity_profiles row (backfill worked)
  if exists (
    select 1 from auth.users u
    left join public.identity_profiles p on p.id = u.id
    where p.id is null
  ) then
    raise exception 'Some auth users lack identity_profiles rows — backfill failed';
  end if;

  -- 10. has_permission denies an unknown permission
  if public.has_permission(auth.uid(), 'identity.nonexistent.permission') then
    raise exception 'has_permission returned true for nonexistent permission';
  end if;

  raise notice '✓ verify_identity: all checks passed';
end $$;