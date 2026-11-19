-- verify_foundation.sql — Phase C structural + functional verification.

do $$
declare
  v_count     int;
  v_school    uuid;
  v_perm      text;
  v_uuid      uuid;
  v_super     uuid := '00000000-0000-0000-0000-00000000aa01';
  v_teacher   uuid := '00000000-0000-0000-0000-00000000aa02';
  v_principal uuid := '00000000-0000-0000-0000-00000000aa03';
begin
  -- ==========================================================================
  -- 1. foundation_school singleton
  -- ==========================================================================
  select count(*) into v_count from public.foundation_school;
  if v_count != 1 then
    raise exception 'foundation_school must have exactly 1 row, found %', v_count;
  end if;

  select id into v_school from public.foundation_school;
  if public.ssa_school_id() != v_school then
    raise exception 'ssa_school_id() mismatch';
  end if;

  -- ==========================================================================
  -- 2. All foundation tables exist
  -- ==========================================================================
  foreach v_perm in array array[
    'foundation_school', 'permissions', 'roles', 'role_permissions',
    'user_roles', 'user_permission_grants', 'user_permission_revokes',
    'permission_audit', 'user_devices', 'user_sessions'
  ] loop
    if not exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = v_perm
    ) then
      raise exception 'Missing table public.%', v_perm;
    end if;
  end loop;

  -- ==========================================================================
  -- 3. RLS enabled everywhere
  -- ==========================================================================
  select count(*) into v_count
  from pg_tables
  where schemaname = 'public'
    and tablename in (
      'foundation_school','permissions','roles','role_permissions',
      'user_roles','user_permission_grants','user_permission_revokes',
      'permission_audit','user_devices','user_sessions'
    )
    and rowsecurity = true;
  if v_count != 10 then
    raise exception 'RLS missing on some foundation tables (%/10 enabled)', v_count;
  end if;

  -- ==========================================================================
  -- 4. Permissions and roles seeded
  -- ==========================================================================
  select count(*) into v_count from public.permissions;
  if v_count < 150 then
    raise exception 'Expected >=150 permissions, got %', v_count;
  end if;

  select count(*) into v_count from public.roles where is_system = true;
  if v_count != 9 then
    raise exception 'Expected 9 system roles, got %', v_count;
  end if;

  -- ==========================================================================
  -- 5. has_permission base cases
  -- ==========================================================================
  if public.has_permission(null, 'identity.user.read') then
    raise exception 'has_permission(NULL) must be false';
  end if;
  if public.has_permission(gen_random_uuid(), 'identity.user.read') then
    raise exception 'has_permission(unknown) must be false';
  end if;

  -- ==========================================================================
  -- 6. Functional tests with real users
  -- ==========================================================================
  -- Clean any leftovers from a previous aborted run.
  delete from auth.users where id in (v_super, v_teacher, v_principal);

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data
  ) values
    ('00000000-0000-0000-0000-000000000000', v_super,
     'authenticated', 'authenticated', 'verify-super@internal', '',
     now(), now(), now(),
     '{"provider":"email","providers":["email"]}', '{}'),
    ('00000000-0000-0000-0000-000000000000', v_teacher,
     'authenticated', 'authenticated', 'verify-teacher@internal', '',
     now(), now(), now(),
     '{"provider":"email","providers":["email"]}', '{}'),
    ('00000000-0000-0000-0000-000000000000', v_principal,
     'authenticated', 'authenticated', 'verify-principal@internal', '',
     now(), now(), now(),
     '{"provider":"email","providers":["email"]}', '{}');

  -- Assign roles directly (postgres bypasses RLS/RPC guards for tests).
  insert into public.user_roles (user_id, role_id, granted_by)
  select v_super, id, v_super from public.roles where code = 'super_admin';
  insert into public.user_roles (user_id, role_id, granted_by)
  select v_teacher, id, v_super from public.roles where code = 'class_teacher';
  insert into public.user_roles (user_id, role_id, granted_by)
  select v_principal, id, v_super from public.roles where code = 'principal';

  -- Test 6.1 — super_admin has everything via bypass
  if not public.has_permission(v_super, 'anything.fake') then
    raise exception 'super_admin bypass failed for has_permission';
  end if;

  -- Test 6.2 — principal lacks admin-only permissions
  if public.has_permission(v_principal, 'identity.permission.grant') then
    raise exception 'principal must not have identity.permission.grant';
  end if;

  -- Test 6.3 — principal has read permissions
  if not public.has_permission(v_principal, 'finance.invoice.read') then
    raise exception 'principal must have finance.invoice.read';
  end if;

  -- Test 6.4 — class_teacher has attendance and marks, not finance
  if not public.has_permission(v_teacher, 'attendance.register.save') then
    raise exception 'class_teacher must have attendance.register.save';
  end if;
  if public.has_permission(v_teacher, 'finance.invoice.read') then
    raise exception 'class_teacher must not have finance.invoice.read';
  end if;

  -- Test 6.5 — get_my_permissions mirrors has_permission for super_admin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_super)::text,
    true
  );
  select count(*) into v_count from public.get_my_permissions();
  if v_count < 150 then
    raise exception
      'get_my_permissions for super_admin returned % (expected >= 150) — '
      'super_admin bypass not mirrored', v_count;
  end if;

  -- Test 6.6 — get_my_permissions for class_teacher is bounded
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_teacher)::text,
    true
  );
  select count(*) into v_count from public.get_my_permissions();
  if v_count > 40 then
    raise exception
      'get_my_permissions for class_teacher returned % (expected <= 40) — '
      'role bundle too broad', v_count;
  end if;

  -- Test 6.7 — scoped grant behavior
  perform set_config('request.jwt.claims', '', true);
  insert into public.user_permission_grants
    (user_id, permission_code, scope, granted_by)
  values
    (v_teacher, 'finance.statement.read',
     jsonb_build_object('stream', '11111111-1111-1111-1111-111111111111'),
     v_super);

  -- Global check: scoped grant should NOT satisfy a global check
  if public.has_permission(v_teacher, 'finance.statement.read') then
    raise exception 'scoped grant must not satisfy global has_permission';
  end if;
  -- Scoped check: should match
  if not public.has_permission(
    v_teacher,
    'finance.statement.read',
    jsonb_build_object('stream', '11111111-1111-1111-1111-111111111111')
  ) then
    raise exception 'scoped grant must satisfy matching scoped has_permission';
  end if;

  -- Test 6.8 — direct revoke overrides role grant
  insert into public.user_permission_revokes
    (user_id, permission_code, reason, revoked_by)
  values
    (v_teacher, 'attendance.register.save', 'verify test', v_super);

  if public.has_permission(v_teacher, 'attendance.register.save') then
    raise exception 'direct revoke must override role grant';
  end if;

  -- Cleanup
  perform set_config('request.jwt.claims', '', true);
  delete from auth.users where id in (v_super, v_teacher, v_principal);

  -- ==========================================================================
  -- 7. RPC grants and realtime
  -- ==========================================================================
  select count(*) into v_count
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'grant_permission', 'revoke_permission', 'lift_revoke',
      'assign_role', 'unassign_role',
      'register_device', 'heartbeat_session',
      'revoke_other_sessions', 'sign_out_everywhere',
      'get_my_permissions', 'get_school_id'
    )
    and has_function_privilege('authenticated', p.oid, 'execute');
  if v_count < 11 then
    raise exception 'Only %/11 foundation RPCs granted to authenticated', v_count;
  end if;

  foreach v_perm in array array[
    'user_roles', 'user_permission_grants',
    'user_permission_revokes', 'user_sessions'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
        and tablename = v_perm
    ) then
      raise exception 'Realtime missing table: %', v_perm;
    end if;
  end loop;

  raise notice '✓ verify_foundation: all checks passed';
end $$;