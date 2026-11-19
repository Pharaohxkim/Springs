-- 0008_notification_foundation.sql — Notifications, push plumbing, presence support.
-- Foundation-owned. Domains insert into `notifications` from their own
-- SECURITY DEFINER RPCs; the `emit_notification` RPC is for admins only.

-- =============================================================================
-- Permission: foundation.notification.emit
-- =============================================================================

insert into public.permissions (code, domain, scope_kind, description) values
  ('foundation.notification.emit', 'foundation', 'global', 'Send a manual notification to another user')
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_code)
select r.id, 'foundation.notification.emit'
from public.roles r
where r.code in ('principal', 'deputy')
on conflict do nothing;

-- =============================================================================
-- Notifications
-- =============================================================================

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null default 'info',
  title       text not null check (length(trim(title)) between 1 and 200),
  body        text,
  payload     jsonb not null default '{}'::jsonb,
  action_url  text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index notifications_user_all_idx
  on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx
  on public.notifications (user_id, created_at desc) where read_at is null;
create index notifications_cleanup_idx
  on public.notifications (created_at) where read_at is not null;

alter table public.notifications enable row level security;

create policy notifications_read on public.notifications
  for select using (user_id = (select auth.uid()));

-- =============================================================================
-- RPCs
--
-- emit_notification: admin-only path for manual notifications.
-- Domain RPCs (already SECURITY DEFINER) insert directly; they don't need
-- this function and shouldn't require the caller to hold this permission.
-- =============================================================================

create or replace function public.emit_notification(
  p_target_user_id  uuid,
  p_kind            text,
  p_title           text,
  p_body            text,
  p_payload         jsonb,
  p_action_url      text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if v_actor is not null then
    if not public.has_permission(v_actor, 'foundation.notification.emit') then
      raise exception 'Missing foundation.notification.emit' using errcode = '42501';
    end if;
  end if;

  insert into public.notifications (user_id, kind, title, body, payload, action_url)
  values (
    p_target_user_id,
    coalesce(p_kind, 'info'),
    p_title,
    p_body,
    coalesce(p_payload, '{}'::jsonb),
    p_action_url
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.emit_notification(uuid, text, text, text, jsonb, text) from public;
grant execute on function public.emit_notification(uuid, text, text, text, jsonb, text) to authenticated;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id
    and user_id = auth.uid()
    and read_at is null;
end;
$$;

revoke all on function public.mark_notification_read(uuid) from public;
grant execute on function public.mark_notification_read(uuid) to authenticated;

create or replace function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_affected int;
begin
  update public.notifications
  set read_at = now()
  where user_id = auth.uid() and read_at is null;

  get diagnostics v_affected = row_count;
  return v_affected;
end;
$$;

revoke all on function public.mark_all_notifications_read() from public;
grant execute on function public.mark_all_notifications_read() to authenticated;

create or replace function public.delete_notification(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.notifications
  where id = p_notification_id and user_id = auth.uid();
end;
$$;

revoke all on function public.delete_notification(uuid) from public;
grant execute on function public.delete_notification(uuid) to authenticated;

-- =============================================================================
-- Realtime: notifications INSERT/UPDATE deliver to open clients
-- =============================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- =============================================================================
-- Push fan-out trigger — Phase J's worker listens on 'push:send'
-- =============================================================================

create or replace function public.fn_notify_push()
returns trigger
language plpgsql
as $$
begin
  perform pg_notify('push:send', new.id::text);
  return new;
end;
$$;

revoke all on function public.fn_notify_push() from public;

create trigger notifications_push
  after insert on public.notifications
  for each row execute function public.fn_notify_push();

-- =============================================================================
-- Push token columns on user_devices
-- =============================================================================

alter table public.user_devices
  add column push_token    text,
  add column push_platform text check (push_platform in ('fcm', 'apns'));

create or replace function public.set_push_token(
  p_device_id      text,
  p_push_token     text,
  p_push_platform  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_push_platform not in ('fcm', 'apns') then
    raise exception 'Invalid push platform: %', p_push_platform using errcode = '22023';
  end if;

  update public.user_devices
  set push_token = p_push_token, push_platform = p_push_platform
  where user_id = v_actor
    and device_id = p_device_id
    and revoked_at is null;
end;
$$;

revoke all on function public.set_push_token(text, text, text) from public;
grant execute on function public.set_push_token(text, text, text) to authenticated;

create or replace function public.clear_push_token(p_device_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.user_devices
  set push_token = null, push_platform = null
  where user_id = auth.uid()
    and device_id = p_device_id
    and revoked_at is null;
end;
$$;

revoke all on function public.clear_push_token(text) from public;
grant execute on function public.clear_push_token(text) to authenticated;

-- =============================================================================
-- Cleanup — read notifications older than 90 days are safe to remove.
-- Scheduled job in Phase J (J3) will call this nightly.
-- =============================================================================

create or replace function public.cleanup_old_notifications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_affected int;
begin
  delete from public.notifications
  where read_at is not null
    and created_at < now() - interval '90 days';

  get diagnostics v_affected = row_count;
  return v_affected;
end;
$$;

revoke all on function public.cleanup_old_notifications() from public;
-- Intentionally no grant to authenticated; called by the scheduler only.