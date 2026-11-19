-- 0005_sessions_devices.sql — Cross-device session awareness.

create table public.user_devices (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null default public.ssa_school_id(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  device_id     text not null,
  label         text not null,
  kind          text not null check (kind in ('phone', 'tablet', 'desktop')),
  capabilities  jsonb not null default '{}'::jsonb,
  last_seen_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz
);

create unique index user_devices_user_device_uniq
  on public.user_devices (user_id, device_id) where revoked_at is null;

create table public.user_sessions (
  id                 uuid primary key default gen_random_uuid(),
  school_id          uuid not null default public.ssa_school_id(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  device_id          text not null,
  status             text not null default 'active'
                     check (status in ('active', 'idle', 'background', 'revoked')),
  started_at         timestamptz not null default now(),
  last_heartbeat_at  timestamptz not null default now(),
  ended_at           timestamptz
);

create unique index user_sessions_active_uniq
  on public.user_sessions (user_id, device_id) where status = 'active';
create index user_sessions_user_idx on public.user_sessions (user_id);
create index user_sessions_status_idx on public.user_sessions (status) where status = 'active';

alter table public.user_devices enable row level security;
create policy user_devices_read on public.user_devices
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.user.read'))
  );

alter table public.user_sessions enable row level security;
create policy user_sessions_read on public.user_sessions
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'identity.user.read'))
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_sessions'
  ) then
    alter publication supabase_realtime add table public.user_sessions;
  end if;
end $$;

-- =============================================================================
-- RPCs
-- =============================================================================

create or replace function public.register_device(
  p_device_id     text,
  p_label         text,
  p_kind          text,
  p_capabilities  jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_device_id   uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_kind not in ('phone', 'tablet', 'desktop') then
    raise exception 'Invalid device kind: %', p_kind using errcode = '22023';
  end if;

  insert into public.user_devices
    (user_id, device_id, label, kind, capabilities, last_seen_at)
  values
    (v_actor, p_device_id, p_label, p_kind, coalesce(p_capabilities, '{}'::jsonb), now())
  on conflict (user_id, device_id) where revoked_at is null do update
    set label        = excluded.label,
        kind         = excluded.kind,
        capabilities = excluded.capabilities,
        last_seen_at = now()
  returning id into v_device_id;

  -- A previously revoked device can re-register: no active row exists, so
  -- no conflict, so a fresh session row is inserted. The prior revoked row
  -- is kept as history.
  insert into public.user_sessions (user_id, device_id, status, last_heartbeat_at)
  values (v_actor, p_device_id, 'active', now())
  on conflict (user_id, device_id) where status = 'active' do update
    set last_heartbeat_at = now();

  perform public.fn_permission_audit(
    'device.registered', v_actor, v_actor, p_device_id,
    jsonb_build_object('label', p_label, 'kind', p_kind)
  );

  return v_device_id;
end;
$$;

revoke all on function public.register_device(text, text, text, jsonb) from public;
grant execute on function public.register_device(text, text, text, jsonb) to authenticated;

-- Signature change: returns boolean (true = alive, false = revoked).
-- Client signs itself out on false. Defensive DROP handles re-apply.
drop function if exists public.heartbeat_session(text) cascade;

create or replace function public.heartbeat_session(p_device_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_affected int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  update public.user_sessions
  set last_heartbeat_at = now(), status = 'active'
  where user_id = v_actor
    and device_id = p_device_id
    and status != 'revoked';

  get diagnostics v_affected = row_count;

  if v_affected = 0 then
    return false;
  end if;

  update public.user_devices
  set last_seen_at = now()
  where user_id = v_actor
    and device_id = p_device_id
    and revoked_at is null;

  return true;
end;
$$;

revoke all on function public.heartbeat_session(text) from public;
grant execute on function public.heartbeat_session(text) to authenticated;

create or replace function public.revoke_other_sessions(p_keep_device_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_affected int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  update public.user_sessions
  set status = 'revoked', ended_at = now()
  where user_id = v_actor
    and device_id != p_keep_device_id
    and status = 'active';

  get diagnostics v_affected = row_count;

  perform public.fn_permission_audit(
    'session.revoked', v_actor, v_actor, p_keep_device_id,
    jsonb_build_object('count', v_affected)
  );

  return v_affected;
end;
$$;

revoke all on function public.revoke_other_sessions(text) from public;
grant execute on function public.revoke_other_sessions(text) to authenticated;

create or replace function public.sign_out_everywhere()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_affected int;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  update public.user_sessions
  set status = 'revoked', ended_at = now()
  where user_id = v_actor and status = 'active';

  get diagnostics v_affected = row_count;

  perform public.fn_permission_audit(
    'session.revoked_all', v_actor, v_actor, null,
    jsonb_build_object('count', v_affected)
  );

  return v_affected;
end;
$$;

revoke all on function public.sign_out_everywhere() from public;
grant execute on function public.sign_out_everywhere() to authenticated;