do $$
declare
  v_def text;
  v_policy text;
begin
  if to_regprocedure('public.identity_can_access_student(uuid)') is null
     or to_regprocedure('public.identity_can_access_guardian(uuid)') is null
     or to_regprocedure('public.identity_can_access_stream(uuid)') is null then
    raise exception 'Expected role-scope access helpers';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.people_get_student_unscoped_0022(uuid)',
    'execute'
  ) then
    raise exception 'Unscoped student detail RPC is executable by authenticated';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.identity_get_user_unscoped_0022(uuid)',
    'execute'
  ) then
    raise exception 'Unscoped identity detail RPC is executable by authenticated';
  end if;

  select pg_get_functiondef(
    'public.identity_list_users(text,text,text,integer,integer)'::regprocedure
  ) into v_def;
  if position('identity.role.read' in v_def) = 0 then
    raise exception 'Identity list does not gate role filtering';
  end if;

  select qual into v_policy
  from pg_policies
  where schemaname = 'public'
    and tablename = 'students'
    and policyname = 'students_read';
  if v_policy is null or position('identity_can_access_student' in v_policy) = 0 then
    raise exception 'Student RLS policy does not enforce role scope';
  end if;

  select pg_get_functiondef(
    'public.people_list_staff(text,text,boolean,integer,integer)'::regprocedure
  ) into v_def;
  if position('ssa_school_id' in v_def) = 0
     or position('identity.role.read' in v_def) = 0 then
    raise exception 'Staff list is missing school or role-visibility checks';
  end if;

  if exists (
    select 1
    from public.role_permissions rp
    join public.roles r on r.id = rp.role_id
    where r.school_id = public.ssa_school_id()
      and r.code in ('class_teacher', 'subject_teacher', 'staff')
      and rp.permission_code = 'identity.user.read'
  ) then
    raise exception 'Non-administrator role bundle retains identity.user.read';
  end if;

  if not exists (
    select 1
    from public.role_permissions rp
    join public.roles r on r.id = rp.role_id
    where r.school_id = public.ssa_school_id()
      and r.code = 'student'
      and rp.permission_code = 'people.student.read'
  ) then
    raise exception 'Student role is missing people.student.read';
  end if;

  raise notice 'verify_role_scope_enforcement: all checks passed';
end
$$;
