-- 0006_offline_foundation.sql — Offline engine smoke test + sync contract.
-- The `smoke_notes` table is not a real domain. It exists to prove the
-- cache/outbox/pull pattern end-to-end before Domain 0 builds on it.
-- Once Phase E is validated, this table can be dropped (a future migration).

create table public.smoke_notes (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  title        text not null check (length(trim(title)) between 1 and 200),
  body         text not null default '',
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create index smoke_notes_updated_idx on public.smoke_notes (updated_at desc)
  where deleted_at is null;
create index smoke_notes_created_by_idx on public.smoke_notes (created_by);

create trigger smoke_notes_touch
  before update on public.smoke_notes
  for each row execute function public.fn_touch_updated_at();

alter table public.smoke_notes enable row level security;

create policy smoke_notes_read on public.smoke_notes
  for select using (
    deleted_at is null
    and (
      created_by = (select auth.uid())
      or (select public.has_permission((select auth.uid()), 'identity.user.read'))
    )
  );

-- Writes go through RPCs only; no INSERT/UPDATE/DELETE policies.
-- A direct client write is rejected by RLS.

create or replace function public.create_smoke_note(p_title text, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  insert into public.smoke_notes (title, body, created_by)
  values (p_title, coalesce(p_body, ''), v_actor)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.create_smoke_note(text, text) from public;
grant execute on function public.create_smoke_note(text, text) to authenticated;

create or replace function public.update_smoke_note(p_id uuid, p_title text, p_body text)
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

  update public.smoke_notes
  set title = p_title, body = coalesce(p_body, '')
  where id = p_id
    and deleted_at is null
    and (
      created_by = v_actor
      or public.has_permission(v_actor, 'identity.user.read')
    );

  if not found then
    raise exception 'Note not found or access denied' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.update_smoke_note(uuid, text, text) from public;
grant execute on function public.update_smoke_note(uuid, text, text) to authenticated;

create or replace function public.delete_smoke_note(p_id uuid)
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

  update public.smoke_notes
  set deleted_at = now()
  where id = p_id
    and deleted_at is null
    and (
      created_by = v_actor
      or public.has_permission(v_actor, 'identity.user.read')
    );

  if not found then
    raise exception 'Note not found or access denied' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.delete_smoke_note(uuid) from public;
grant execute on function public.delete_smoke_note(uuid) to authenticated;

-- Pull tick — the sync signal that drives client invalidation.
-- One row per domain. Client caches the last-seen value; when it changes,
-- the client invalidates its React Query caches for that domain and refetches.

create or replace function public.pull_tick(p_domain text)
returns table (entity text, latest_updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_domain = 'smoke' then
    return query
      select 'notes'::text, max(updated_at) from public.smoke_notes
        where created_by = auth.uid() or public.has_permission(auth.uid(), 'identity.user.read');
    return;
  end if;

  -- Future domains add branches here in their own migrations.
end;
$$;

revoke all on function public.pull_tick(text) from public;
grant execute on function public.pull_tick(text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'smoke_notes'
  ) then
    alter publication supabase_realtime add table public.smoke_notes;
  end if;
end $$;