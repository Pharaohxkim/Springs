-- 0007_document_foundation.sql — Branding, jobs, exports, imports.
-- Foundation-owned. Consumed by every domain through the barrel.

-- =============================================================================
-- Branding (school identity — crest, name, letterhead)
-- =============================================================================

create table public.foundation_branding (
  singleton                 integer primary key default 1 check (singleton = 1),
  school_id                 uuid not null default public.ssa_school_id(),
  school_name               text not null default 'Suzzie Springs Academy',
  address                   text,
  phone                     text,
  email                     text,
  motto                     text,
  crest_path                text,
  watermark_path            text,
  signature_primary_path    text,
  signature_secondary_path  text,
  updated_at                timestamptz not null default now()
);

insert into public.foundation_branding (singleton) values (1)
  on conflict (singleton) do nothing;

create trigger foundation_branding_touch
  before update on public.foundation_branding
  for each row execute function public.fn_touch_updated_at();

alter table public.foundation_branding enable row level security;

create policy foundation_branding_read on public.foundation_branding
  for select using ((select auth.uid()) is not null);

create or replace function public.update_branding(
  p_school_name     text,
  p_address         text,
  p_phone           text,
  p_email           text,
  p_motto           text,
  p_crest_path      text,
  p_watermark_path  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'settings.branding.manage') then
    raise exception 'Missing settings.branding.manage' using errcode = '42501';
  end if;

  update public.foundation_branding
  set school_name      = coalesce(p_school_name, school_name),
      address          = p_address,
      phone            = p_phone,
      email            = p_email,
      motto            = p_motto,
      crest_path       = p_crest_path,
      watermark_path   = p_watermark_path
  where singleton = 1;
end;
$$;

revoke all on function public.update_branding(text, text, text, text, text, text, text) from public;
grant execute on function public.update_branding(text, text, text, text, text, text, text) to authenticated;

-- =============================================================================
-- Jobs (async work queue — consumed by Python worker in Phase J)
-- =============================================================================

create table public.jobs (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null default public.ssa_school_id(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  kind          text not null,
  status        text not null default 'queued'
                check (status in ('queued', 'running', 'done', 'failed', 'cancelled')),
  params        jsonb not null default '{}'::jsonb,
  result        jsonb,
  error         text,
  attempts      integer not null default 0,
  max_attempts  integer not null default 3,
  created_at    timestamptz not null default now(),
  started_at    timestamptz,
  completed_at  timestamptz,
  updated_at    timestamptz not null default now()
);

create index jobs_queue_idx on public.jobs (status, created_at)
  where status in ('queued', 'running');
create index jobs_user_idx on public.jobs (user_id, created_at desc);

create trigger jobs_touch
  before update on public.jobs
  for each row execute function public.fn_touch_updated_at();

alter table public.jobs enable row level security;

create policy jobs_read on public.jobs
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'foundation.job.read'))
  );

create or replace function public.submit_job(p_kind text, p_params jsonb)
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

  if p_kind = 'render_pdf' then
    if not (select public.has_permission(v_actor, 'foundation.document.export')) then
      raise exception 'Missing foundation.document.export' using errcode = '42501';
    end if;
  elsif p_kind = 'render_xlsx' then
    if not (select public.has_permission(v_actor, 'foundation.document.export')) then
      raise exception 'Missing foundation.document.export' using errcode = '42501';
    end if;
  else
    raise exception 'Unknown job kind: %', p_kind using errcode = '22023';
  end if;

  insert into public.jobs (user_id, kind, params)
  values (v_actor, p_kind, p_params)
  returning id into v_id;

  -- Wake the worker (Phase J adds the listener).
  perform pg_notify('jobs:queued', v_id::text);

  return v_id;
end;
$$;

revoke all on function public.submit_job(text, jsonb) from public;
grant execute on function public.submit_job(text, jsonb) to authenticated;

create or replace function public.cancel_job(p_job_id uuid)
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

  update public.jobs
  set status = 'cancelled', completed_at = now()
  where id = p_job_id
    and user_id = v_actor
    and status in ('queued', 'running');
end;
$$;

revoke all on function public.cancel_job(uuid) from public;
grant execute on function public.cancel_job(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'jobs'
  ) then
    alter publication supabase_realtime add table public.jobs;
  end if;
end $$;

-- =============================================================================
-- Audit tables
-- =============================================================================

create table public.document_exports (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  user_id      uuid not null references auth.users(id),
  job_id       uuid references public.jobs(id) on delete set null,
  format       text not null check (format in ('pdf', 'xlsx', 'csv')),
  scope        text not null,
  storage_path text,
  size_bytes   bigint,
  created_at   timestamptz not null default now()
);

create index document_exports_user_idx on public.document_exports (user_id, created_at desc);

alter table public.document_exports enable row level security;

create policy document_exports_read on public.document_exports
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'foundation.document.export'))
  );

create table public.import_batches (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null default public.ssa_school_id(),
  user_id        uuid not null references auth.users(id),
  import_kind    text not null,
  filename       text,
  rows_total     integer not null default 0,
  rows_committed integer not null default 0,
  rows_failed    integer not null default 0,
  errors         jsonb,
  status         text not null default 'pending'
                 check (status in ('pending', 'validated', 'committed', 'failed', 'discarded')),
  created_at     timestamptz not null default now(),
  completed_at   timestamptz
);

alter table public.import_batches enable row level security;

create policy import_batches_read on public.import_batches
  for select using (
    user_id = (select auth.uid())
    or (select public.has_permission((select auth.uid()), 'foundation.import.execute'))
  );

-- =============================================================================
-- Storage bucket + policies
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('suzzie-springs-documents', 'suzzie-springs-documents', false)
on conflict (id) do nothing;

-- Branding files: readable by any authenticated user (needed for print/render).
drop policy if exists storage_branding_read on storage.objects;
create policy storage_branding_read on storage.objects
  for select using (
    bucket_id = 'suzzie-springs-documents'
    and (storage.foldername(name))[1] = '_foundation'
    and auth.uid() is not null
  );

-- Branding files: writable by admins with the branding permission.
drop policy if exists storage_branding_write on storage.objects;
create policy storage_branding_write on storage.objects
  for insert with check (
    bucket_id = 'suzzie-springs-documents'
    and (storage.foldername(name))[1] = '_foundation'
    and public.has_permission(auth.uid(), 'settings.branding.manage')
  );

-- User exports: only the requesting user can read their own files.
drop policy if exists storage_exports_read on storage.objects;
create policy storage_exports_read on storage.objects
  for select using (
    bucket_id = 'suzzie-springs-documents'
    and (storage.foldername(name))[1] = '_exports'
    and (storage.foldername(name))[2] = auth.uid()::text
  );