-- 0027_teaching_timetable.sql — Domain 3 Part 3.3A: Timetable backend + admin core
-- Owner: Domain 3 freeze contract
-- Depends on: 0001–0026.
--
-- Adds:
--   • 6 tables (templates, periods, rooms, stream settings, versions, slots)
--   • Seed: default template with 8 weekday periods + 4 Saturday periods
--   • ~27 RPCs (template/room/stream settings CRUD, draft editing,
--     generation, conflict detection, publish, amend)
--   • teaching_events channel extended with timetable event kinds
--
-- Versioning model (Q-A): publishing freezes the current draft as an
-- immutable version, snapshotting teacher/subject/room per slot. Post-publish
-- allocation changes leave the published version intact ("as of" semantics)
-- and surface as stale warnings until the admin amends and republishes.
--
-- Per-day templates (Q-B): a template stores periods keyed by
-- (day_of_week, index). Monday can have 10 rows, Saturday 5.
--
-- Saturday tuition (Q-C): same template. Streams that don't run Saturday
-- simply never get Saturday slots assigned by generation.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.academic_streams') is null then
    raise exception 'Domain 1 missing: academic_streams';
  end if;
  if to_regclass('public.teaching_allocations') is null then
    raise exception 'Part 3.2 missing: teaching_allocations';
  end if;
end $$;

-- =============================================================================
-- 1. Tables
-- =============================================================================

create table if not exists public.timetable_templates (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  name        text not null,
  description text,
  is_default  boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists templates_name_uniq
  on public.timetable_templates (school_id, lower(name));
create unique index if not exists templates_default_uniq
  on public.timetable_templates (school_id) where is_default = true;

create trigger templates_touch
  before update on public.timetable_templates
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.timetable_periods (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  template_id uuid not null references public.timetable_templates(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  index       smallint not null check (index between 1 and 20),
  name        text not null,
  start_time  time not null,
  end_time    time not null,
  is_break    boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint periods_index_uniq unique (template_id, day_of_week, index),
  constraint periods_time_check check (start_time < end_time)
);

create index if not exists periods_template_idx
  on public.timetable_periods (template_id, day_of_week, index);

create table if not exists public.timetable_rooms (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  name        text not null,
  capacity    smallint,
  room_type   text not null default 'classroom'
              check (room_type in ('classroom','lab','hall','outdoor','other')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists rooms_name_uniq
  on public.timetable_rooms (school_id, lower(name));

create trigger rooms_touch
  before update on public.timetable_rooms
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.timetable_stream_settings (
  stream_id       uuid primary key references public.academic_streams(id) on delete cascade,
  school_id       uuid not null default public.ssa_school_id(),
  template_id     uuid not null references public.timetable_templates(id) on delete restrict,
  default_room_id uuid references public.timetable_rooms(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger stream_settings_touch
  before update on public.timetable_stream_settings
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.timetable_versions (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null default public.ssa_school_id(),
  stream_id      uuid not null references public.academic_streams(id) on delete restrict,
  version_number int not null check (version_number > 0),
  published_at   timestamptz not null default now(),
  published_by   uuid references auth.users(id) on delete set null,
  notes          text,
  constraint version_uniq unique (stream_id, version_number)
);

create index if not exists versions_published_idx
  on public.timetable_versions (stream_id, published_at desc);

create table if not exists public.timetable_slots (
  id                         uuid primary key default gen_random_uuid(),
  school_id                  uuid not null default public.ssa_school_id(),
  stream_id                  uuid not null references public.academic_streams(id) on delete restrict,
  version_id                 uuid references public.timetable_versions(id) on delete cascade,
  day_of_week                smallint not null check (day_of_week between 1 and 7),
  period_index               smallint not null check (period_index between 1 and 20),
  allocation_id              uuid not null references public.teaching_allocations(id) on delete restrict,
  room_id                    uuid references public.timetable_rooms(id) on delete set null,
  snapshot_teacher_profile_id uuid references auth.users(id) on delete set null,
  snapshot_subject_id        uuid references public.subjects(id) on delete set null,
  snapshot_room_name         text,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);

create unique index if not exists slots_draft_uniq
  on public.timetable_slots (stream_id, day_of_week, period_index)
  where version_id is null;
create unique index if not exists slots_version_uniq
  on public.timetable_slots (stream_id, version_id, day_of_week, period_index)
  where version_id is not null;
create index if not exists slots_stream_idx
  on public.timetable_slots (stream_id, version_id);
create index if not exists slots_allocation_idx
  on public.timetable_slots (allocation_id);

create trigger slots_touch
  before update on public.timetable_slots
  for each row execute function public.fn_touch_updated_at();

-- =============================================================================
-- 2. RLS — read-only for the caller; writes via RPCs
-- =============================================================================

alter table public.timetable_templates enable row level security;
create policy templates_read on public.timetable_templates
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.timetable.read'))
  );

alter table public.timetable_periods enable row level security;
create policy periods_read on public.timetable_periods
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.timetable.read'))
  );

alter table public.timetable_rooms enable row level security;
create policy rooms_read on public.timetable_rooms
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.timetable.read'))
  );

alter table public.timetable_stream_settings enable row level security;
create policy stream_settings_read on public.timetable_stream_settings
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.timetable.read'))
  );

alter table public.timetable_versions enable row level security;
create policy versions_read on public.timetable_versions
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.timetable.read'))
  );

alter table public.timetable_slots enable row level security;
create policy slots_read on public.timetable_slots
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.timetable.read'))
  );

-- =============================================================================
-- 3. Seed: default template + periods
-- =============================================================================

do $$
declare
  v_template_id uuid;
  v_existing    uuid;
begin
  select id into v_existing
  from public.timetable_templates
  where is_default = true
  limit 1;

  if v_existing is not null then
    return;
  end if;

  insert into public.timetable_templates (name, description, is_default, is_active)
  values (
    'Default',
    'Standard Kenyan schedule: 8 periods Mon–Fri, 4 on Saturday',
    true, true
  ) returning id into v_template_id;

  -- Mon–Fri: 8 lesson periods + short break + lunch
  insert into public.timetable_periods
    (template_id, day_of_week, index, name, start_time, end_time, is_break)
  select
    v_template_id, d.day, p.idx, p.name, p.start_time, p.end_time, p.is_break
  from
    (values (1),(2),(3),(4),(5)) as d(day),
    (values
      (1, 'Period 1', '08:00'::time, '08:40'::time, false),
      (2, 'Period 2', '08:40'::time, '09:20'::time, false),
      (3, 'Break',    '09:20'::time, '09:40'::time, true),
      (4, 'Period 3', '09:40'::time, '10:20'::time, false),
      (5, 'Period 4', '10:20'::time, '11:00'::time, false),
      (6, 'Period 5', '11:00'::time, '11:40'::time, false),
      (7, 'Lunch',    '11:40'::time, '12:30'::time, true),
      (8, 'Period 6', '12:30'::time, '13:10'::time, false),
      (9, 'Period 7', '13:10'::time, '13:50'::time, false),
      (10,'Period 8', '13:50'::time, '14:30'::time, false)
    ) as p(idx, name, start_time, end_time, is_break);

  -- Saturday: 4 lesson periods + short break
  insert into public.timetable_periods
    (template_id, day_of_week, index, name, start_time, end_time, is_break)
  select
    v_template_id, 6, p.idx, p.name, p.start_time, p.end_time, p.is_break
  from (values
    (1, 'Period 1', '09:00'::time, '09:40'::time, false),
    (2, 'Period 2', '09:40'::time, '10:20'::time, false),
    (3, 'Break',    '10:20'::time, '10:40'::time, true),
    (4, 'Period 3', '10:40'::time, '11:20'::time, false),
    (5, 'Period 4', '11:20'::time, '12:00'::time, false)
  ) as p(idx, name, start_time, end_time, is_break);

  -- Sunday: no periods (school closed)
end $$;

-- =============================================================================
-- 4. Helpers
-- =============================================================================

-- Resolve effective template for a stream. Returns the template_id assigned
-- to the stream, or the default template if no explicit assignment exists,
-- or NULL if no templates exist at all.
create or replace function public.teaching_effective_template_for_stream(p_stream_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select template_id from public.timetable_stream_settings where stream_id = p_stream_id),
    (select id from public.timetable_templates where is_default = true and is_active = true limit 1)
  );
$$;

revoke all on function public.teaching_effective_template_for_stream(uuid) from public;
grant execute on function public.teaching_effective_template_for_stream(uuid) to authenticated;

-- Occupied cells for a given teacher across OTHER streams (both draft and
-- latest-published-per-stream). Used by generation and conflict checks.
-- Returns rows of (day_of_week, period_index).
create or replace function public.teaching_teacher_busy_cells(
  p_teacher_id uuid,
  p_exclude_stream_id uuid default null
)
returns table (day_of_week smallint, period_index smallint)
language sql
stable
security definer
set search_path = public
as $$
  with published_latest as (
    select distinct on (stream_id) id, stream_id
    from public.timetable_versions
    order by stream_id, version_number desc
  )
  select ts.day_of_week, ts.period_index
  from public.timetable_slots ts
  join public.teaching_allocations ta on ta.id = ts.allocation_id
  where ta.teacher_profile_id = p_teacher_id
    and (p_exclude_stream_id is null or ts.stream_id <> p_exclude_stream_id)
    and (
      -- Draft slots of any stream
      ts.version_id is null
      -- Or slots of the latest published version of any stream
      or ts.version_id in (select id from published_latest)
    );
$$;

revoke all on function public.teaching_teacher_busy_cells(uuid, uuid) from public;
grant execute on function public.teaching_teacher_busy_cells(uuid, uuid) to authenticated;

-- Same for rooms.
create or replace function public.teaching_room_busy_cells(
  p_room_id uuid,
  p_exclude_stream_id uuid default null
)
returns table (day_of_week smallint, period_index smallint)
language sql
stable
security definer
set search_path = public
as $$
  with published_latest as (
    select distinct on (stream_id) id, stream_id
    from public.timetable_versions
    order by stream_id, version_number desc
  )
  select ts.day_of_week, ts.period_index
  from public.timetable_slots ts
  where ts.room_id = p_room_id
    and (p_exclude_stream_id is null or ts.stream_id <> p_exclude_stream_id)
    and (
      ts.version_id is null
      or ts.version_id in (select id from published_latest)
    );
$$;

revoke all on function public.teaching_room_busy_cells(uuid, uuid) from public;
grant execute on function public.teaching_room_busy_cells(uuid, uuid) to authenticated;

-- =============================================================================
-- 5. Template RPCs
-- =============================================================================

create or replace function public.teaching_list_timetable_templates()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id,
      'name', t.name,
      'description', t.description,
      'is_default', t.is_default,
      'is_active', t.is_active,
      'days_configured', (
        select count(distinct day_of_week)
        from public.timetable_periods
        where template_id = t.id
      ),
      'total_periods', (
        select count(*) from public.timetable_periods where template_id = t.id
      ),
      'lesson_periods', (
        select count(*) from public.timetable_periods
        where template_id = t.id and not is_break
      ),
      'streams_using', (
        select count(*) from public.timetable_stream_settings where template_id = t.id
      )
    ) order by t.is_default desc, t.name)
    from public.timetable_templates t
    where t.is_active = true
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_timetable_templates() from public;
grant execute on function public.teaching_list_timetable_templates() to authenticated;

create or replace function public.teaching_get_timetable_template(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'id', t.id,
      'name', t.name,
      'description', t.description,
      'is_default', t.is_default,
      'is_active', t.is_active,
      'periods', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', p.id,
          'day_of_week', p.day_of_week,
          'index', p.index,
          'name', p.name,
          'start_time', p.start_time,
          'end_time', p.end_time,
          'is_break', p.is_break
        ) order by p.day_of_week, p.index)
        from public.timetable_periods p
        where p.template_id = t.id
      ), '[]'::jsonb)
    )
    from public.timetable_templates t
    where t.id = p_id
  );
end;
$$;

revoke all on function public.teaching_get_timetable_template(uuid) from public;
grant execute on function public.teaching_get_timetable_template(uuid) to authenticated;

create or replace function public.teaching_create_timetable_template(
  p_name        text,
  p_description text default null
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
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Template name required' using errcode = '22023';
  end if;

  insert into public.timetable_templates (name, description, is_default, is_active)
  values (trim(p_name), nullif(trim(p_description), ''), false, true)
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.template.created', v_actor, null, 'template:' || v_id::text,
    jsonb_build_object('name', p_name)
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_create_timetable_template(text, text) from public;
grant execute on function public.teaching_create_timetable_template(text, text) to authenticated;

create or replace function public.teaching_update_timetable_template(
  p_template_id uuid,
  p_patch       jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  update public.timetable_templates set
    name        = coalesce(nullif(trim(p_patch->>'name'), ''), name),
    description = case when p_patch ? 'description'
                    then nullif(p_patch->>'description', '') else description end
  where id = p_template_id;

  perform public.fn_permission_audit(
    'teaching.template.updated', v_actor, null, 'template:' || p_template_id::text,
    jsonb_build_object('patch_keys', (select jsonb_agg(k) from jsonb_object_keys(p_patch) k))
  );
end;
$$;

revoke all on function public.teaching_update_timetable_template(uuid, jsonb) from public;
grant execute on function public.teaching_update_timetable_template(uuid, jsonb) to authenticated;

create or replace function public.teaching_set_default_template(p_template_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  if not exists (select 1 from public.timetable_templates where id = p_template_id and is_active = true) then
    raise exception 'Template not found or inactive' using errcode = '02000';
  end if;

  update public.timetable_templates set is_default = false where is_default = true;
  update public.timetable_templates set is_default = true where id = p_template_id;

  perform public.fn_permission_audit(
    'teaching.template.set_default', v_actor, null, 'template:' || p_template_id::text,
    '{}'::jsonb
  );
end;
$$;

revoke all on function public.teaching_set_default_template(uuid) from public;
grant execute on function public.teaching_set_default_template(uuid) to authenticated;

create or replace function public.teaching_set_period(
  p_template_id uuid,
  p_day         smallint,
  p_index       smallint,
  p_patch       jsonb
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
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;
  if p_day < 1 or p_day > 7 or p_index < 1 or p_index > 20 then
    raise exception 'Invalid day or index' using errcode = '22023';
  end if;

  insert into public.timetable_periods
    (template_id, day_of_week, index, name, start_time, end_time, is_break)
  values (
    p_template_id, p_day, p_index,
    coalesce(p_patch->>'name', 'Period ' || p_index::text),
    (p_patch->>'start_time')::time,
    (p_patch->>'end_time')::time,
    coalesce((p_patch->>'is_break')::boolean, false)
  )
  on conflict (template_id, day_of_week, index) do update set
    name = coalesce(nullif(p_patch->>'name', ''), public.timetable_periods.name),
    start_time = coalesce((p_patch->>'start_time')::time, public.timetable_periods.start_time),
    end_time = coalesce((p_patch->>'end_time')::time, public.timetable_periods.end_time),
    is_break = coalesce((p_patch->>'is_break')::boolean, public.timetable_periods.is_break)
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.template.period_set', v_actor, null, 'template:' || p_template_id::text,
    jsonb_build_object('day', p_day, 'index', p_index)
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_set_period(uuid, smallint, smallint, jsonb) from public;
grant execute on function public.teaching_set_period(uuid, smallint, smallint, jsonb) to authenticated;

create or replace function public.teaching_delete_period(
  p_template_id uuid,
  p_day         smallint,
  p_index       smallint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  -- Refuse if any slot references this period cell
  if exists (
    select 1 from public.timetable_slots ts
    join public.timetable_stream_settings tss on tss.stream_id = ts.stream_id
    where tss.template_id = p_template_id
      and ts.day_of_week = p_day
      and ts.period_index = p_index
  ) then
    raise exception 'Period is referenced by timetable slots; clear those first'
      using errcode = '23503';
  end if;

  delete from public.timetable_periods
  where template_id = p_template_id and day_of_week = p_day and index = p_index;

  perform public.fn_permission_audit(
    'teaching.template.period_deleted', v_actor, null, 'template:' || p_template_id::text,
    jsonb_build_object('day', p_day, 'index', p_index)
  );
end;
$$;

revoke all on function public.teaching_delete_period(uuid, smallint, smallint) from public;
grant execute on function public.teaching_delete_period(uuid, smallint, smallint) to authenticated;

-- =============================================================================
-- 6. Room RPCs
-- =============================================================================

create or replace function public.teaching_list_timetable_rooms()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'name', r.name,
      'capacity', r.capacity,
      'room_type', r.room_type,
      'is_active', r.is_active
    ) order by r.name)
    from public.timetable_rooms r
    where r.is_active = true
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_timetable_rooms() from public;
grant execute on function public.teaching_list_timetable_rooms() to authenticated;

create or replace function public.teaching_create_timetable_room(
  p_name      text,
  p_capacity  smallint default null,
  p_room_type text default 'classroom'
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
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 1 then
    raise exception 'Room name required' using errcode = '22023';
  end if;
  if p_room_type not in ('classroom','lab','hall','outdoor','other') then
    raise exception 'Invalid room type' using errcode = '22023';
  end if;

  insert into public.timetable_rooms (name, capacity, room_type, is_active)
  values (trim(p_name), p_capacity, p_room_type, true)
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.room.created', v_actor, null, 'room:' || v_id::text,
    jsonb_build_object('name', p_name)
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_create_timetable_room(text, smallint, text) from public;
grant execute on function public.teaching_create_timetable_room(text, smallint, text) to authenticated;

create or replace function public.teaching_update_timetable_room(
  p_room_id uuid,
  p_patch   jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  update public.timetable_rooms set
    name      = coalesce(nullif(trim(p_patch->>'name'), ''), name),
    capacity  = case when p_patch ? 'capacity'
                  then nullif(p_patch->>'capacity', '')::smallint else capacity end,
    room_type = coalesce(nullif(p_patch->>'room_type', ''), room_type)
  where id = p_room_id;

  perform public.fn_permission_audit(
    'teaching.room.updated', v_actor, null, 'room:' || p_room_id::text,
    jsonb_build_object('patch_keys', (select jsonb_agg(k) from jsonb_object_keys(p_patch) k))
  );
end;
$$;

revoke all on function public.teaching_update_timetable_room(uuid, jsonb) from public;
grant execute on function public.teaching_update_timetable_room(uuid, jsonb) to authenticated;

create or replace function public.teaching_set_room_active(
  p_room_id   uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  update public.timetable_rooms set is_active = p_is_active where id = p_room_id;

  perform public.fn_permission_audit(
    'teaching.room.toggled', v_actor, null, 'room:' || p_room_id::text,
    jsonb_build_object('is_active', p_is_active)
  );
end;
$$;

revoke all on function public.teaching_set_room_active(uuid, boolean) from public;
grant execute on function public.teaching_set_room_active(uuid, boolean) to authenticated;

-- =============================================================================
-- 7. Stream settings RPC
-- =============================================================================

create or replace function public.teaching_assign_stream_template(
  p_stream_id     uuid,
  p_template_id   uuid,
  p_default_room_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  if not exists (select 1 from public.academic_streams where id = p_stream_id) then
    raise exception 'Stream not found' using errcode = '02000';
  end if;
  if not exists (select 1 from public.timetable_templates where id = p_template_id and is_active = true) then
    raise exception 'Template not found or inactive' using errcode = '02000';
  end if;

  insert into public.timetable_stream_settings (stream_id, template_id, default_room_id)
  values (p_stream_id, p_template_id, p_default_room_id)
  on conflict (stream_id) do update set
    template_id = excluded.template_id,
    default_room_id = excluded.default_room_id;

  perform public.fn_permission_audit(
    'teaching.stream_settings.updated', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('template_id', p_template_id, 'default_room_id', p_default_room_id)
  );
end;
$$;

revoke all on function public.teaching_assign_stream_template(uuid, uuid, uuid) from public;
grant execute on function public.teaching_assign_stream_template(uuid, uuid, uuid) to authenticated;

-- =============================================================================
-- 8. Reads
-- =============================================================================

-- Publish status overview for the landing page.
create or replace function public.teaching_timetable_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'streams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'stream_id', s.id,
        'stream_name', s.name,
        'grade_id', s.grade_id,
        'grade_name', g.name,
        'grade_sequence', g.sequence,
        'year_id', s.year_id,
        'year_name', y.name,
        'has_draft', (
          select exists (
            select 1 from public.timetable_slots
            where stream_id = s.id and version_id is null
          )
        ),
        'published_version', (
          select jsonb_build_object(
            'id', tv.id,
            'version_number', tv.version_number,
            'published_at', tv.published_at
          )
          from public.timetable_versions tv
          where tv.stream_id = s.id
          order by tv.version_number desc
          limit 1
        ),
        'stale_slot_count', (
          select count(*)::int
          from public.timetable_slots ts
          join public.teaching_allocations ta on ta.id = ts.allocation_id
          where ts.stream_id = s.id
            and ts.version_id is not null
            and ts.version_id = (
              select id from public.timetable_versions
              where stream_id = s.id order by version_number desc limit 1
            )
            and (
              ts.snapshot_teacher_profile_id is distinct from ta.teacher_profile_id
              or ta.is_active = false
            )
        )
      ) order by g.sequence, s.name)
      from public.academic_streams s
      join public.academic_grades g on g.id = s.grade_id
      join public.academic_years  y on y.id = s.year_id
      where s.is_active = true
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.teaching_timetable_overview() from public;
grant execute on function public.teaching_timetable_overview() to authenticated;

-- Stream draft view (what admin is editing).
create or replace function public.teaching_get_stream_timetable_draft(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_template_id uuid;
  v_stream record;
  v_version record;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  select s.id, s.name, s.grade_id, s.year_id,
         g.name as grade_name, g.sequence as grade_sequence,
         y.name as year_name, y.locked_at as year_locked_at
  into v_stream
  from public.academic_streams s
  join public.academic_grades g on g.id = s.grade_id
  join public.academic_years  y on y.id = s.year_id
  where s.id = p_stream_id;

  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  v_template_id := public.teaching_effective_template_for_stream(p_stream_id);

  select id, version_number, published_at
  into v_version
  from public.timetable_versions
  where stream_id = p_stream_id
  order by version_number desc
  limit 1;

  return jsonb_build_object(
    'stream', jsonb_build_object(
      'id', v_stream.id,
      'name', v_stream.name,
      'grade_id', v_stream.grade_id,
      'grade_name', v_stream.grade_name,
      'grade_sequence', v_stream.grade_sequence,
      'year_id', v_stream.year_id,
      'year_name', v_stream.year_name,
      'year_locked_at', v_stream.year_locked_at
    ),
    'template', case
      when v_template_id is null then null
      else (
        select jsonb_build_object(
          'id', t.id,
          'name', t.name,
          'is_default', t.is_default,
          'periods', coalesce((
            select jsonb_agg(jsonb_build_object(
              'day_of_week', p.day_of_week,
              'index', p.index,
              'name', p.name,
              'start_time', p.start_time,
              'end_time', p.end_time,
              'is_break', p.is_break
            ) order by p.day_of_week, p.index)
            from public.timetable_periods p
            where p.template_id = t.id
          ), '[]'::jsonb)
        )
        from public.timetable_templates t where t.id = v_template_id
      )
    end,
    'slots', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ts.id,
        'day_of_week', ts.day_of_week,
        'period_index', ts.period_index,
        'allocation_id', ta.id,
        'subject_id', subj.id,
        'subject_name', subj.name,
        'subject_code', subj.code,
        'subject_color', subj.color,
        'teacher_profile_id', ta.teacher_profile_id,
        'teacher_name', sr.full_name,
        'room_id', ts.room_id,
        'room_name', tr.name
      ))
      from public.timetable_slots ts
      join public.teaching_allocations ta on ta.id = ts.allocation_id
      join public.subjects subj on subj.id = ta.subject_id
      join public.staff_records sr on sr.profile_id = ta.teacher_profile_id
      left join public.timetable_rooms tr on tr.id = ts.room_id
      where ts.stream_id = p_stream_id and ts.version_id is null
    ), '[]'::jsonb),
    'published_version', case
      when v_version.id is null then null
      else jsonb_build_object(
        'id', v_version.id,
        'version_number', v_version.version_number,
        'published_at', v_version.published_at
      )
    end
  );
end;
$$;

revoke all on function public.teaching_get_stream_timetable_draft(uuid) from public;
grant execute on function public.teaching_get_stream_timetable_draft(uuid) to authenticated;

-- Slot writes
create or replace function public.teaching_upsert_slot(
  p_stream_id     uuid,
  p_day           smallint,
  p_period        smallint,
  p_allocation_id uuid,
  p_room_id       uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
  v_locked timestamptz;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  select y.locked_at into v_locked
  from public.academic_streams s
  join public.academic_years y on y.id = s.year_id
  where s.id = p_stream_id;
  if v_locked is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  -- Allocation must belong to this stream and be active
  if not exists (
    select 1 from public.teaching_allocations
    where id = p_allocation_id and stream_id = p_stream_id and is_active = true
  ) then
    raise exception 'Allocation does not belong to stream or is inactive' using errcode = '22023';
  end if;

  insert into public.timetable_slots
    (stream_id, day_of_week, period_index, allocation_id, room_id)
  values
    (p_stream_id, p_day, p_period, p_allocation_id, p_room_id)
  on conflict (stream_id, day_of_week, period_index) where version_id is null
  do update set
    allocation_id = excluded.allocation_id,
    room_id = excluded.room_id
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.slot.upserted', v_actor, null, 'slot:' || v_id::text,
    jsonb_build_object('stream_id', p_stream_id, 'day', p_day, 'period', p_period)
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_upsert_slot(uuid, smallint, smallint, uuid, uuid) from public;
grant execute on function public.teaching_upsert_slot(uuid, smallint, smallint, uuid, uuid) to authenticated;

create or replace function public.teaching_clear_slot(
  p_stream_id uuid,
  p_day       smallint,
  p_period    smallint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  delete from public.timetable_slots
  where stream_id = p_stream_id
    and day_of_week = p_day
    and period_index = p_period
    and version_id is null;

  perform public.fn_permission_audit(
    'teaching.slot.cleared', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('day', p_day, 'period', p_period)
  );
end;
$$;

revoke all on function public.teaching_clear_slot(uuid, smallint, smallint) from public;
grant execute on function public.teaching_clear_slot(uuid, smallint, smallint) to authenticated;

create or replace function public.teaching_clear_draft(p_stream_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_count int;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  delete from public.timetable_slots
  where stream_id = p_stream_id and version_id is null;

  get diagnostics v_count = row_count;

  perform public.fn_permission_audit(
    'teaching.draft.cleared', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('cleared', v_count)
  );

  return v_count;
end;
$$;

revoke all on function public.teaching_clear_draft(uuid) from public;
grant execute on function public.teaching_clear_draft(uuid) to authenticated;

-- =============================================================================
-- 9. Conflict detection
-- =============================================================================

create or replace function public.teaching_detect_timetable_conflicts(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_blocking jsonb := '[]'::jsonb;
  v_warnings jsonb := '[]'::jsonb;
  v_has_draft boolean;
  v_latest_version_id uuid;
  v_rec record;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.timetable_slots
    where stream_id = p_stream_id and version_id is null
  ) into v_has_draft;

  select id into v_latest_version_id
  from public.timetable_versions
  where stream_id = p_stream_id
  order by version_number desc limit 1;

  -- Teacher double-booking on drafts
  for v_rec in
    select ts.id as slot_id, ts.day_of_week, ts.period_index,
           ta.teacher_profile_id, sr.full_name as teacher_name, subj.name as subject_name
    from public.timetable_slots ts
    join public.teaching_allocations ta on ta.id = ts.allocation_id
    join public.staff_records sr on sr.profile_id = ta.teacher_profile_id
    join public.subjects subj on subj.id = ta.subject_id
    where ts.stream_id = p_stream_id and ts.version_id is null
  loop
    if exists (
      select 1 from public.teaching_teacher_busy_cells(v_rec.teacher_profile_id, p_stream_id) bus
      where bus.day_of_week = v_rec.day_of_week
        and bus.period_index = v_rec.period_index
    ) then
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'kind', 'teacher_double_book',
        'slot_id', v_rec.slot_id,
        'day_of_week', v_rec.day_of_week,
        'period_index', v_rec.period_index,
        'message', format('%s is scheduled in another stream at day %s period %s',
          v_rec.teacher_name, v_rec.day_of_week, v_rec.period_index),
        'teacher_name', v_rec.teacher_name,
        'subject_name', v_rec.subject_name
      ));
    end if;
  end loop;

  -- Room double-booking on drafts
  for v_rec in
    select ts.id as slot_id, ts.day_of_week, ts.period_index, ts.room_id, tr.name as room_name
    from public.timetable_slots ts
    join public.timetable_rooms tr on tr.id = ts.room_id
    where ts.stream_id = p_stream_id and ts.version_id is null and ts.room_id is not null
  loop
    if exists (
      select 1 from public.teaching_room_busy_cells(v_rec.room_id, p_stream_id) bus
      where bus.day_of_week = v_rec.day_of_week
        and bus.period_index = v_rec.period_index
    ) then
      v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
        'kind', 'room_double_book',
        'slot_id', v_rec.slot_id,
        'day_of_week', v_rec.day_of_week,
        'period_index', v_rec.period_index,
        'message', format('Room %s is scheduled in another stream at day %s period %s',
          v_rec.room_name, v_rec.day_of_week, v_rec.period_index),
        'room_name', v_rec.room_name
      ));
    end if;
  end loop;

  -- Inactive allocations referenced by drafts
  for v_rec in
    select ts.id as slot_id, subj.name as subject_name
    from public.timetable_slots ts
    join public.teaching_allocations ta on ta.id = ts.allocation_id
    join public.subjects subj on subj.id = ta.subject_id
    where ts.stream_id = p_stream_id and ts.version_id is null and ta.is_active = false
  loop
    v_blocking := v_blocking || jsonb_build_array(jsonb_build_object(
      'kind', 'inactive_allocation',
      'slot_id', v_rec.slot_id,
      'message', format('Slot references inactive allocation for %s', v_rec.subject_name),
      'subject_name', v_rec.subject_name
    ));
  end loop;

  -- Curriculum gaps: subject in grade curriculum with 0 scheduled slots
  for v_rec in
    select subj.name as subject_name, subj.id as subject_id
    from public.subject_grades sg
    join public.subjects subj on subj.id = sg.subject_id
    join public.academic_streams s on s.grade_id = sg.grade_id
    where s.id = p_stream_id
      and subj.is_active = true
      and not exists (
        select 1 from public.timetable_slots ts
        join public.teaching_allocations ta on ta.id = ts.allocation_id
        where ts.stream_id = p_stream_id
          and ts.version_id is null
          and ta.subject_id = sg.subject_id
      )
  loop
    v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
      'kind', 'curriculum_gap',
      'subject_id', v_rec.subject_id,
      'subject_name', v_rec.subject_name,
      'message', format('%s is in the grade curriculum but has no scheduled slots', v_rec.subject_name)
    ));
  end loop;

  -- Over-allocated: allocation target > scheduled count
  for v_rec in
    select ta.id as allocation_id, subj.name as subject_name,
           ta.periods_per_week as target,
           (select count(*) from public.timetable_slots ts
            where ts.stream_id = p_stream_id and ts.version_id is null
              and ts.allocation_id = ta.id)::int as scheduled
    from public.teaching_allocations ta
    join public.subjects subj on subj.id = ta.subject_id
    where ta.stream_id = p_stream_id and ta.is_active = true
  loop
    if v_rec.scheduled < v_rec.target then
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'kind', 'under_scheduled',
        'allocation_id', v_rec.allocation_id,
        'subject_name', v_rec.subject_name,
        'target', v_rec.target,
        'scheduled', v_rec.scheduled,
        'message', format('%s: %s of %s periods scheduled',
          v_rec.subject_name, v_rec.scheduled, v_rec.target)
      ));
    elsif v_rec.scheduled > v_rec.target then
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'kind', 'over_scheduled',
        'allocation_id', v_rec.allocation_id,
        'subject_name', v_rec.subject_name,
        'target', v_rec.target,
        'scheduled', v_rec.scheduled,
        'message', format('%s: %s scheduled but target is %s',
          v_rec.subject_name, v_rec.scheduled, v_rec.target)
      ));
    end if;
  end loop;

  -- Stale slots on published version (post-publish allocation changes)
  if v_latest_version_id is not null then
    for v_rec in
      select ts.id as slot_id, ts.snapshot_teacher_profile_id,
             ta.teacher_profile_id as current_teacher_id,
             subj.name as subject_name
      from public.timetable_slots ts
      join public.teaching_allocations ta on ta.id = ts.allocation_id
      join public.subjects subj on subj.id = ta.subject_id
      where ts.stream_id = p_stream_id
        and ts.version_id = v_latest_version_id
        and (ts.snapshot_teacher_profile_id is distinct from ta.teacher_profile_id
             or ta.is_active = false)
    loop
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'kind', 'stale_published_slot',
        'slot_id', v_rec.slot_id,
        'subject_name', v_rec.subject_name,
        'message', format('%s: allocation changed since publish — amend and republish',
          v_rec.subject_name)
      ));
    end loop;
  end if;

  return jsonb_build_object(
    'blocking', v_blocking,
    'warnings', v_warnings,
    'blocking_count', jsonb_array_length(v_blocking),
    'warning_count', jsonb_array_length(v_warnings),
    'has_draft', v_has_draft
  );
end;
$$;

revoke all on function public.teaching_detect_timetable_conflicts(uuid) from public;
grant execute on function public.teaching_detect_timetable_conflicts(uuid) to authenticated;

-- =============================================================================
-- 10. Generation
-- =============================================================================

create or replace function public.teaching_generate_draft(
  p_stream_id       uuid,
  p_strategy        text default 'conflict_free',
  p_seed            int  default 0,
  p_fill_empty_only boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_locked timestamptz;
  v_grade_sequence int;
  v_template_id uuid;
  v_teacher_loads jsonb;
  v_alloc record;
  v_cell record;
  v_slot_created int := 0;
  v_unfilled jsonb := '[]'::jsonb;
  v_scheduled_for_alloc int;
  v_class_teacher_profile_id uuid;
  v_placed_slot uuid;
  v_allocations jsonb;
  v_cells jsonb;
  v_strategy text := coalesce(p_strategy, 'conflict_free');
begin
  if not public.has_permission(v_actor, 'teaching.timetable.generate') then
    raise exception 'Missing teaching.timetable.generate' using errcode = '42501';
  end if;
  if v_strategy not in ('class_teacher_clustered','conflict_free') then
    raise exception 'Unknown strategy: %', v_strategy using errcode = '22023';
  end if;

  select s.grade_id, g.sequence, y.locked_at
  into v_grade_sequence, v_grade_sequence, v_locked
  from public.academic_streams s
  join public.academic_grades g on g.id = s.grade_id
  join public.academic_years y on y.id = s.year_id
  where s.id = p_stream_id;

  if v_locked is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  v_template_id := public.teaching_effective_template_for_stream(p_stream_id);
  if v_template_id is null then
    raise exception 'No template assigned to this stream and no default template exists'
      using errcode = '02000';
  end if;

  select class_teacher_id into v_class_teacher_profile_id
  from public.academic_streams where id = p_stream_id;

  if not p_fill_empty_only then
    delete from public.timetable_slots
    where stream_id = p_stream_id and version_id is null;
  end if;

  -- Load allocations sorted by strategy
  if v_strategy = 'class_teacher_clustered' and v_class_teacher_profile_id is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'allocation_id', ta.id,
      'teacher_id', ta.teacher_profile_id,
      'subject_id', ta.subject_id,
      'subject_name', subj.name,
      'periods_target', ta.periods_per_week,
      'is_class_teacher', ta.teacher_profile_id = v_class_teacher_profile_id
    ) order by
      case when ta.teacher_profile_id = v_class_teacher_profile_id then 0 else 1 end,
      ta.periods_per_week desc,
      subj.name
    ), '[]'::jsonb)
    into v_allocations
    from public.teaching_allocations ta
    join public.subjects subj on subj.id = ta.subject_id
    where ta.stream_id = p_stream_id and ta.is_active = true;
  else
    -- conflict_free: highest-loaded teachers first
    select coalesce(jsonb_agg(jsonb_build_object(
      'allocation_id', ta.id,
      'teacher_id', ta.teacher_profile_id,
      'subject_id', ta.subject_id,
      'subject_name', subj.name,
      'periods_target', ta.periods_per_week,
      'is_class_teacher', false
    ) order by teacher_load desc, ta.periods_per_week desc, subj.name), '[]'::jsonb)
    into v_allocations
    from public.teaching_allocations ta
    join public.subjects subj on subj.id = ta.subject_id
    left join lateral (
      select coalesce(sum(periods_per_week), 0)::int as teacher_load
      from public.teaching_allocations ta2
      where ta2.teacher_profile_id = ta.teacher_profile_id and ta2.is_active = true
    ) l on true
    where ta.stream_id = p_stream_id and ta.is_active = true;
  end if;

  -- Load available cells (non-break periods) in strategy-preferred order
  if v_strategy = 'class_teacher_clustered' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'day', p.day_of_week,
      'idx', p.index
    ) order by
      -- mornings first
      case when p.index <= 6 then 0 else 1 end,
      p.index,
      p.day_of_week
    ), '[]'::jsonb)
    into v_cells
    from public.timetable_periods p
    where p.template_id = v_template_id and p.is_break = false;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
      'day', p.day_of_week,
      'idx', p.index
    ) order by
      p.index,
      ((p.day_of_week * 31 + p.index * 17 + p_seed * 13) % 1000),
      p.day_of_week
    ), '[]'::jsonb)
    into v_cells
    from public.timetable_periods p
    where p.template_id = v_template_id and p.is_break = false;
  end if;

  -- Place each allocation
  for v_alloc in
    select * from jsonb_to_recordset(v_allocations) as x(
      allocation_id uuid, teacher_id uuid, subject_id uuid,
      subject_name text, periods_target smallint, is_class_teacher boolean
    )
  loop
    select count(*) into v_scheduled_for_alloc
    from public.timetable_slots
    where stream_id = p_stream_id
      and version_id is null
      and allocation_id = v_alloc.allocation_id;

    for v_cell in
      select * from jsonb_to_recordset(v_cells) as c(day smallint, idx smallint)
    loop
      exit when v_scheduled_for_alloc >= v_alloc.periods_target;

      -- Skip if cell already occupied in draft
      if exists (
        select 1 from public.timetable_slots
        where stream_id = p_stream_id
          and version_id is null
          and day_of_week = v_cell.day
          and period_index = v_cell.idx
      ) then
        continue;
      end if;

      -- Skip if teacher busy elsewhere
      if exists (
        select 1 from public.teaching_teacher_busy_cells(v_alloc.teacher_id, p_stream_id) bus
        where bus.day_of_week = v_cell.day
          and bus.period_index = v_cell.idx
      ) then
        continue;
      end if;

      insert into public.timetable_slots
        (stream_id, day_of_week, period_index, allocation_id)
      values
        (p_stream_id, v_cell.day, v_cell.idx, v_alloc.allocation_id);

      v_scheduled_for_alloc := v_scheduled_for_alloc + 1;
      v_slot_created := v_slot_created + 1;
    end loop;

    if v_scheduled_for_alloc < v_alloc.periods_target then
      v_unfilled := v_unfilled || jsonb_build_array(jsonb_build_object(
        'allocation_id', v_alloc.allocation_id,
        'subject_name', v_alloc.subject_name,
        'target', v_alloc.periods_target,
        'scheduled', v_scheduled_for_alloc,
        'missing', v_alloc.periods_target - v_scheduled_for_alloc
      ));
    end if;
  end loop;

  perform public.fn_permission_audit(
    'teaching.timetable.generated', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object(
      'strategy', v_strategy,
      'seed', p_seed,
      'slots_created', v_slot_created,
      'unfilled', jsonb_array_length(v_unfilled)
    )
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object(
      'kind', 'timetable.draft_generated',
      'stream_id', p_stream_id,
      'slots_created', v_slot_created
    )::text
  );

  return jsonb_build_object(
    'slots_created', v_slot_created,
    'unfilled', v_unfilled,
    'strategy', v_strategy
  );
end;
$$;

revoke all on function public.teaching_generate_draft(uuid, text, int, boolean) from public;
grant execute on function public.teaching_generate_draft(uuid, text, int, boolean) to authenticated;

-- =============================================================================
-- 11. Publish
-- =============================================================================

create or replace function public.teaching_publish_timetable(
  p_stream_id uuid,
  p_notes     text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_locked timestamptz;
  v_draft_count int;
  v_conflicts jsonb;
  v_next_version int;
  v_version_id uuid;
  v_version_number int;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.publish') then
    raise exception 'Missing teaching.timetable.publish' using errcode = '42501';
  end if;

  select y.locked_at into v_locked
  from public.academic_streams s
  join public.academic_years y on y.id = s.year_id
  where s.id = p_stream_id;
  if v_locked is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  select count(*) into v_draft_count
  from public.timetable_slots
  where stream_id = p_stream_id and version_id is null;
  if v_draft_count = 0 then
    raise exception 'Cannot publish an empty draft. Generate or add slots first.'
      using errcode = '22023';
  end if;

  v_conflicts := public.teaching_detect_timetable_conflicts(p_stream_id);
  if (v_conflicts->>'blocking_count')::int > 0 then
    raise exception 'Cannot publish: % blocking conflict(s). Resolve them first.',
      v_conflicts->>'blocking_count'
      using errcode = '22023';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_next_version
  from public.timetable_versions where stream_id = p_stream_id;

  insert into public.timetable_versions
    (stream_id, version_number, published_by, notes)
  values
    (p_stream_id, v_next_version, v_actor, nullif(trim(p_notes), ''))
  returning id, version_number into v_version_id, v_version_number;

  -- Freeze the draft as this version, snapshotting teacher/subject/room
  update public.timetable_slots ts
  set version_id = v_version_id,
      snapshot_teacher_profile_id = ta.teacher_profile_id,
      snapshot_subject_id = ta.subject_id,
      snapshot_room_name = tr.name
  from public.teaching_allocations ta
  left join public.timetable_rooms tr on tr.id = ts.room_id
  where ts.allocation_id = ta.id
    and ts.stream_id = p_stream_id
    and ts.version_id is null;

  perform public.fn_permission_audit(
    'teaching.timetable.published', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('version_number', v_version_number, 'slot_count', v_draft_count)
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object(
      'kind', 'timetable.published',
      'stream_id', p_stream_id,
      'version_number', v_version_number
    )::text
  );

  return jsonb_build_object(
    'version_id', v_version_id,
    'version_number', v_version_number,
    'slot_count', v_draft_count
  );
end;
$$;

revoke all on function public.teaching_publish_timetable(uuid, text) from public;
grant execute on function public.teaching_publish_timetable(uuid, text) to authenticated;

-- =============================================================================
-- 12. Amend from published
-- =============================================================================

create or replace function public.teaching_amend_from_published(p_stream_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_latest_id uuid;
  v_created int := 0;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.amend') then
    raise exception 'Missing teaching.timetable.amend' using errcode = '42501';
  end if;

  select id into v_latest_id
  from public.timetable_versions
  where stream_id = p_stream_id
  order by version_number desc limit 1;

  if v_latest_id is null then
    raise exception 'No published version to amend from' using errcode = '02000';
  end if;

  -- Clear existing draft
  delete from public.timetable_slots
  where stream_id = p_stream_id and version_id is null;

  -- Copy published version as drafts, skipping inactive allocations
  insert into public.timetable_slots
    (stream_id, day_of_week, period_index, allocation_id, room_id)
  select p_stream_id, ts.day_of_week, ts.period_index, ts.allocation_id, ts.room_id
  from public.timetable_slots ts
  join public.teaching_allocations ta on ta.id = ts.allocation_id
  where ts.stream_id = p_stream_id
    and ts.version_id = v_latest_id
    and ta.is_active = true;

  get diagnostics v_created = row_count;

  perform public.fn_permission_audit(
    'teaching.timetable.amended', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('from_version', v_latest_id, 'slots_copied', v_created)
  );

  return v_created;
end;
$$;

revoke all on function public.teaching_amend_from_published(uuid) from public;
grant execute on function public.teaching_amend_from_published(uuid) to authenticated;

-- =============================================================================
-- 13. Realtime
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'timetable_slots'
  ) then
    alter publication supabase_realtime add table public.timetable_slots;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'timetable_versions'
  ) then
    alter publication supabase_realtime add table public.timetable_versions;
  end if;
end $$;