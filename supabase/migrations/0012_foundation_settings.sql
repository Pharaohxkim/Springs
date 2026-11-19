-- 0012_foundation_settings.sql — User preferences (per-user, not school-wide).
-- Domain 11 owns school-wide settings; this is user-level only.
--
-- Deliberate exception to "writes via RPC only" (A7): preferences are simple
-- per-user CRUD. RLS enforces ownership. No business logic runs on write.

create table public.user_preferences (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  notification_email   boolean not null default true,
  notification_sms     boolean not null default false,
  notification_push    boolean not null default true,
  theme                text not null default 'light'
                       check (theme in ('light', 'dark', 'system')),
  locale               text not null default 'en-KE',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create trigger user_preferences_touch
  before update on public.user_preferences
  for each row execute function public.fn_touch_updated_at();

alter table public.user_preferences enable row level security;

create policy user_preferences_rw on public.user_preferences
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Ensure a preferences row exists for any signed-in user (idempotent).
create or replace function public.ensure_user_preferences()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_preferences (user_id)
  values (auth.uid())
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function public.ensure_user_preferences() from public;
grant execute on function public.ensure_user_preferences() to authenticated;