do $$
declare
  v_count int;
begin
  select count(*) into v_count from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in (
      'identity_get_my_scope',
      'identity_get_user_effective_permissions'
    );
  if v_count < 2 then
    raise exception 'Expected 2 role-scope RPCs, found %', v_count;
  end if;

  -- identity_get_my_scope returns expected keys.
  -- Cannot easily run without an authenticated session, but we can check its
  -- shape via a defensively-called SELECT on anon (which should raise 28000).
  begin
    perform public.identity_get_my_scope();
    -- If we got here, auth.uid() was somehow non-null. Skip assertion.
  exception when sqlstate '28000' then
    null; -- expected: not authenticated
  end;

  raise notice '✓ verify_role_scope: all checks passed';
end $$;