-- 0003_permission_rpcs.sql — All permission mutations go through these.
-- Client cannot write to permission tables directly (RLS).

-- =============================================================================
-- Internal helper — write a permission audit row
-- =============================================================================

create or replace function public.fn_permission_audit(
  p_event_type       text,
  p_actor            uuid,
  p_subject          uuid,
  p_target_ref       text,
  p_payload          jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.permission_audit
    (event_type, actor_id, subject_user_id, target_ref, payload)
  values
    (p_event_type, p_actor, p_subject, p_target_ref, p_payload);
$$;

revoke all on function public.fn_permission_audit(text, uuid, uuid, text, jsonb) from public;

-- =============================================================================
-- assign_role / unassign_role
-- =============================================================================

create or replace function public.assign_role(
  p_target_user_id  uuid,
  p_role_code       text,
  p_reason          text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_role_id     uuid;
  v_assignment  uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.has_permission(v_actor, 'identity.role.manage') then
    raise exception 'Missing identity.role.manage' using errcode = '42501';
  end if;

  if p_target_user_id = v_actor then
    raise exception 'Cannot assign role to self' using errcode = '42501';
  end if;

  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  select id into v_role_id from public.roles where code = p_role_code;
  if v_role_id is null then
    raise exception 'Unknown role: %', p_role_code using errcode = '22023';
  end if;

  insert into public.user_roles (user_id, role_id, granted_by)
  values (p_target_user_id, v_role_id, v_actor)
  on conflict (user_id, role_id) where revoked_at is null do nothing
  returning id into v_assignment;

  if v_assignment is null then
    select id into v_assignment from public.user_roles
    where user_id = p_target_user_id and role_id = v_role_id and revoked_at is null;
    -- idempotent: already assigned
  else
    perform public.fn_permission_audit(
      'role.granted', v_actor, p_target_user_id, p_role_code,
      jsonb_build_object('reason', p_reason)
    );
  end if;

  return v_assignment;
end;
$$;

revoke all on function public.assign_role(uuid, text, text) from public;
grant execute on function public.assign_role(uuid, text, text) to authenticated;

create or replace function public.unassign_role(
  p_target_user_id  uuid,
  p_role_code       text,
  p_reason          text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_role_id  uuid;
  v_affected int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.has_permission(v_actor, 'identity.role.manage') then
    raise exception 'Missing identity.role.manage' using errcode = '42501';
  end if;

  if p_target_user_id = v_actor then
    raise exception 'Cannot unassign role from self' using errcode = '42501';
  end if;

  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  select id into v_role_id from public.roles where code = p_role_code;
  if v_role_id is null then
    raise exception 'Unknown role: %', p_role_code using errcode = '22023';
  end if;

  update public.user_roles
  set revoked_at = now(), revoked_by = v_actor, revocation_reason = p_reason
  where user_id = p_target_user_id
    and role_id = v_role_id
    and revoked_at is null;

  get diagnostics v_affected = row_count;

  if v_affected > 0 then
    perform public.fn_permission_audit(
      'role.revoked', v_actor, p_target_user_id, p_role_code,
      jsonb_build_object('reason', p_reason)
    );
  end if;
end;
$$;

revoke all on function public.unassign_role(uuid, text, text) from public;
grant execute on function public.unassign_role(uuid, text, text) to authenticated;

-- =============================================================================
-- grant_permission / revoke_permission / lift_revoke
-- =============================================================================

create or replace function public.grant_permission(
  p_target_user_id   uuid,
  p_permission_code  text,
  p_scope            jsonb,
  p_reason           text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_scope     jsonb := coalesce(p_scope, '{}'::jsonb);
  v_grant_id  uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.has_permission(v_actor, 'identity.permission.grant') then
    raise exception 'Missing identity.permission.grant' using errcode = '42501';
  end if;

  if p_target_user_id = v_actor then
    raise exception 'Cannot grant to self' using errcode = '42501';
  end if;

  if not public.has_permission(v_actor, p_permission_code, nullif(p_scope, '{}'::jsonb)) then
    raise exception 'Cannot grant permission you do not hold: %', p_permission_code
      using errcode = '42501';
  end if;

  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  if not exists (select 1 from public.permissions where code = p_permission_code) then
    raise exception 'Unknown permission: %', p_permission_code using errcode = '22023';
  end if;

  -- Lift any active revoke on this scope
  update public.user_permission_revokes
  set lifted_at = now(), lifted_by = v_actor
  where user_id = p_target_user_id
    and permission_code = p_permission_code
    and scope = v_scope
    and lifted_at is null;

  insert into public.user_permission_grants
    (user_id, permission_code, scope, granted_by)
  values
    (p_target_user_id, p_permission_code, v_scope, v_actor)
  on conflict (user_id, permission_code, scope) where revoked_at is null do nothing
  returning id into v_grant_id;

  if v_grant_id is null then
    select id into v_grant_id from public.user_permission_grants
    where user_id = p_target_user_id
      and permission_code = p_permission_code
      and scope = v_scope
      and revoked_at is null;
  else
    perform public.fn_permission_audit(
      'permission.granted', v_actor, p_target_user_id, p_permission_code,
      jsonb_build_object('scope', v_scope, 'reason', p_reason)
    );
  end if;

  return v_grant_id;
end;
$$;

revoke all on function public.grant_permission(uuid, text, jsonb, text) from public;
grant execute on function public.grant_permission(uuid, text, jsonb, text) to authenticated;

create or replace function public.revoke_permission(
  p_target_user_id   uuid,
  p_permission_code  text,
  p_scope            jsonb,
  p_reason           text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor      uuid := auth.uid();
  v_scope      jsonb := coalesce(p_scope, '{}'::jsonb);
  v_revoke_id  uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.has_permission(v_actor, 'identity.permission.revoke') then
    raise exception 'Missing identity.permission.revoke' using errcode = '42501';
  end if;

  if p_target_user_id = v_actor then
    raise exception 'Cannot revoke from self' using errcode = '42501';
  end if;

  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  -- Retire the matching grant if present
  update public.user_permission_grants
  set revoked_at = now(), revoked_by = v_actor, revocation_reason = p_reason
  where user_id = p_target_user_id
    and permission_code = p_permission_code
    and scope = v_scope
    and revoked_at is null;

  insert into public.user_permission_revokes
    (user_id, permission_code, scope, revoked_by, reason)
  values
    (p_target_user_id, p_permission_code, v_scope, v_actor, p_reason)
  on conflict (user_id, permission_code, scope) where lifted_at is null do nothing
  returning id into v_revoke_id;

  if v_revoke_id is null then
    select id into v_revoke_id from public.user_permission_revokes
    where user_id = p_target_user_id
      and permission_code = p_permission_code
      and scope = v_scope
      and lifted_at is null;
  else
    perform public.fn_permission_audit(
      'permission.revoked', v_actor, p_target_user_id, p_permission_code,
      jsonb_build_object('scope', v_scope, 'reason', p_reason)
    );
  end if;

  return v_revoke_id;
end;
$$;

revoke all on function public.revoke_permission(uuid, text, jsonb, text) from public;
grant execute on function public.revoke_permission(uuid, text, jsonb, text) to authenticated;

create or replace function public.lift_revoke(
  p_target_user_id   uuid,
  p_permission_code  text,
  p_scope            jsonb,
  p_reason           text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_scope    jsonb := coalesce(p_scope, '{}'::jsonb);
  v_affected int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if not public.has_permission(v_actor, 'identity.permission.grant') then
    raise exception 'Missing identity.permission.grant' using errcode = '42501';
  end if;

  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  update public.user_permission_revokes
  set lifted_at = now(), lifted_by = v_actor
  where user_id = p_target_user_id
    and permission_code = p_permission_code
    and scope = v_scope
    and lifted_at is null;

  get diagnostics v_affected = row_count;

  if v_affected > 0 then
    perform public.fn_permission_audit(
      'permission.revoke_lifted', v_actor, p_target_user_id, p_permission_code,
      jsonb_build_object('scope', v_scope, 'reason', p_reason)
    );
  end if;
end;
$$;

revoke all on function public.lift_revoke(uuid, text, jsonb, text) from public;
grant execute on function public.lift_revoke(uuid, text, jsonb, text) to authenticated;