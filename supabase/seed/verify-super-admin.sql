-- verify-super-admin.sql — confirm the super_admin login is usable.
do $$
declare
  v_roles  text[];
  v_email  text := 'admin@springs.test';
begin
  select array_agg(r.code) into v_roles
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  join auth.users u on u.id = ur.user_id
  where u.email = v_email and ur.revoked_at is null;

  if v_roles is null then
    raise exception 'No active roles for %', v_email;
  end if;
  if not ('super_admin' = any(v_roles)) then
    raise exception '% is not super_admin. Roles: %', v_email, v_roles;
  end if;

  if not exists (
    select 1 from auth.users
    where email = v_email and email_confirmed_at is not null
  ) then
    raise exception '% is not email-confirmed', v_email;
  end if;

  raise notice '✓ super_admin verified: % — roles: %', v_email, v_roles;
end $$;