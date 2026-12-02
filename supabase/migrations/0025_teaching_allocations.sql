-- 0025_teaching_allocations.sql — Domain 3 Part 3.2A: Allocations
-- Owner: Domain 3 freeze contract
-- Depends on: 0001–0024.
--
-- Adds:
--   • public.teaching_allocations (one teacher per stream × subject)
--   • public.teaching_substitutes (reserved table; RPCs come in 3.2B)
--   • 12 RPCs for allocation read/write/bulk/clone
--   • pg_notify channel: teaching_events (extends D-56)
--
-- One teacher per (stream, subject) in v1. Team-teaching and multi-teacher
-- patterns are v3.2.x. Substitutes are the escape hatch for absences and
-- will be wired in 3.2B.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.academic_streams') is null then
    raise exception 'Domain 1 missing: academic_streams';
  end if;
  if to_regclass('public.subjects') is null then
    raise exception 'Part 3.1 missing: subjects';
  end if;
  if to_regclass('public.staff_records') is null then
    raise exception 'Domain 2 missing: staff_records';
  end if;
  if not exists (select 1 from public.permissions where code = 'teaching.allocation.manage') then
    raise exception 'Foundation missing: teaching.allocation.manage';
  end if;
end $$;

-- =============================================================================
-- 1. Tables
-- =============================================================================

create table if not exists public.teaching_allocations (
  id                 uuid primary key default gen_random_uuid(),
  school_id          uuid not null default public.ssa_school_id(),
  stream_id          uuid not null references public.academic_streams(id) on delete restrict,
  subject_id         uuid not null references public.subjects(id) on delete restrict,
  teacher_profile_id uuid not null references auth.users(id) on delete restrict,
  periods_per_week   smallint not null
                     check (periods_per_week between 1 and 40),
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- One teacher per (stream, subject) among active allocations
create unique index if not exists teaching_alloc_active_uniq
  on public.teaching_allocations (stream_id, subject_id) where is_active = true;
create index if not exists teaching_alloc_stream_idx
  on public.teaching_allocations (stream_id) where is_active = true;
create index if not exists teaching_alloc_teacher_idx
  on public.teaching_allocations (teacher_profile_id) where is_active = true;
create index if not exists teaching_alloc_subject_idx
  on public.teaching_allocations (subject_id) where is_active = true;

create trigger teaching_alloc_touch
  before update on public.teaching_allocations
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.teaching_substitutes (
  id                     uuid primary key default gen_random_uuid(),
  school_id              uuid not null default public.ssa_school_id(),
  allocation_id          uuid not null references public.teaching_allocations(id) on delete cascade,
  substitute_profile_id  uuid not null references auth.users(id) on delete restrict,
  from_date              date not null,
  to_date                date not null,
  skip_periods           smallint[] not null default '{}'::smallint[],
  reason                 text,
  created_by             uuid references auth.users(id) on delete set null,
  created_at             timestamptz not null default now(),
  constraint teaching_sub_dates_check check (from_date <= to_date)
);

create index if not exists teaching_sub_alloc_idx
  on public.teaching_substitutes (allocation_id, from_date, to_date);
create index if not exists teaching_sub_substitute_idx
  on public.teaching_substitutes (substitute_profile_id, from_date, to_date);
create index if not exists teaching_sub_active_range_idx
  on public.teaching_substitutes (from_date, to_date);

-- =============================================================================
-- 2. RLS
-- =============================================================================

alter table public.teaching_allocations enable row level security;
create policy teaching_alloc_read on public.teaching_allocations
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.allocation.read'))
  );

alter table public.teaching_substitutes enable row level security;
create policy teaching_sub_read on public.teaching_substitutes
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.allocation.read'))
    or (select public.has_permission((select auth.uid()), 'teaching.allocation.substitute'))
  );

-- =============================================================================
-- 3. Helpers
-- =============================================================================

-- Is the given profile eligible to hold an allocation?
-- Eligible = active staff record + has one of the teaching roles.
create or replace function public.teaching_is_eligible_teacher(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff_records s
    where s.profile_id = p_profile_id and s.is_active = true
  ) and exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_profile_id
      and ur.revoked_at is null
      and r.code in ('super_admin','principal','deputy','class_teacher','subject_teacher','staff')
  );
$$;

revoke all on function public.teaching_is_eligible_teacher(uuid) from public;
grant execute on function public.teaching_is_eligible_teacher(uuid) to authenticated;

-- =============================================================================
-- 4. RPCs — Reads
-- =============================================================================

-- Eligible teachers (active staff + teaching role), with current workload.
create or replace function public.teaching_list_eligible_teachers()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profile_id', s.profile_id,
      'staff_record_id', s.id,
      'full_name', s.full_name,
      'position', s.position,
      'department', s.department,
      'periods_loaded', coalesce((
        select sum(ta.periods_per_week)::int
        from public.teaching_allocations ta
        where ta.teacher_profile_id = s.profile_id and ta.is_active = true
      ), 0),
      'allocations_count', coalesce((
        select count(*)
        from public.teaching_allocations ta
        where ta.teacher_profile_id = s.profile_id and ta.is_active = true
      ), 0),
      'role_labels', (
        select coalesce(jsonb_agg(distinct r.name), '[]'::jsonb)
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = s.profile_id and ur.revoked_at is null
      )
    ) order by s.full_name)
    from public.staff_records s
    where s.is_active = true
      and public.teaching_is_eligible_teacher(s.profile_id)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_eligible_teachers() from public;
grant execute on function public.teaching_list_eligible_teachers() to authenticated;

-- Flat list of allocations with joins. Client groups by stream or teacher.
-- `streams_meta` returns one entry per stream included in the result, with
-- the expected subject count for that stream's grade — so the client can
-- render "6 of 8 assigned" without a second RPC per stream.
create or replace function public.teaching_list_allocations(
  p_year_id     uuid    default null,
  p_grade_id    uuid    default null,
  p_stream_id   uuid    default null,
  p_subject_id  uuid    default null,
  p_teacher_id  uuid    default null,
  p_active      boolean default true
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_stream_ids  uuid[];
  v_items       jsonb;
  v_streams_meta jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  with base as (
    select
      ta.id,
      ta.stream_id,
      str.name       as stream_name,
      gr.id          as grade_id,
      gr.name        as grade_name,
      gr.sequence    as grade_sequence,
      yr.id          as year_id,
      yr.name        as year_name,
      ta.subject_id,
      subj.code      as subject_code,
      subj.name      as subject_name,
      subj.color     as subject_color,
      subj.is_academic,
      ta.teacher_profile_id,
      s.full_name    as teacher_name,
      s.position     as teacher_position,
      ta.periods_per_week,
      ta.is_active,
      ta.created_at,
      exists (
        select 1 from public.teaching_substitutes ts
        where ts.allocation_id = ta.id and ts.to_date >= current_date
      ) as has_active_substitute
    from public.teaching_allocations ta
    join public.academic_streams str on str.id = ta.stream_id
    join public.academic_grades gr  on gr.id = str.grade_id
    join public.academic_years  yr  on yr.id = str.year_id
    join public.subjects subj on subj.id = ta.subject_id
    join public.staff_records s on s.profile_id = ta.teacher_profile_id
    where
      (p_year_id is null or str.year_id = p_year_id)
      and (p_grade_id is null or str.grade_id = p_grade_id)
      and (p_stream_id is null or ta.stream_id = p_stream_id)
      and (p_subject_id is null or ta.subject_id = p_subject_id)
      and (p_teacher_id is null or ta.teacher_profile_id = p_teacher_id)
      and (p_active is null or ta.is_active = p_active)
      and (
        v_is_admin
        or (cardinality(v_stream_ids) > 0 and ta.stream_id = any(v_stream_ids))
        or ta.teacher_profile_id = v_actor
        or (cardinality(v_stream_ids) = 0 and p_teacher_id = v_actor)
      )
  )
  select coalesce(
    jsonb_agg(row_to_json(b.*) order by b.grade_sequence, b.stream_name, b.subject_name),
    '[]'::jsonb
  )
  into v_items
  from base b;

  -- Streams meta — distinct streams with per-stream curriculum counts.
  -- Client uses this to render "X of Y assigned" per stream group even when
  -- some subjects have no allocation.
  with stream_set as (
    select distinct s.id, s.name, g.id as grade_id, g.name as grade_name, g.sequence as grade_sequence, y.id as year_id
    from public.academic_streams s
    join public.academic_grades g on g.id = s.grade_id
    join public.academic_years y on y.id = s.year_id
    where
      s.is_active = true
      and (p_year_id is null or s.year_id = p_year_id)
      and (p_grade_id is null or s.grade_id = p_grade_id)
      and (p_stream_id is null or s.id = p_stream_id)
      and (
        v_is_admin
        or ta_stream_allowed(s.id, v_stream_ids, v_actor)
      )
  )
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'stream_id', ss.id,
      'stream_name', ss.name,
      'grade_id', ss.grade_id,
      'grade_name', ss.grade_name,
      'grade_sequence', ss.grade_sequence,
      'year_id', ss.year_id,
      'curriculum_subject_count', coalesce((
        select count(*)::int from public.subject_grades sg
        where sg.grade_id = ss.grade_id
          and exists (select 1 from public.subjects sb where sb.id = sg.subject_id and sb.is_active = true)
      ), 0)
    ) order by ss.grade_sequence, ss.name),
    '[]'::jsonb
  )
  into v_streams_meta
  from stream_set ss;

  return jsonb_build_object(
    'items', v_items,
    'streams_meta', v_streams_meta,
    'total', jsonb_array_length(v_items)
  );
end;
$$;

revoke all on function public.teaching_list_allocations(uuid, uuid, uuid, uuid, uuid, boolean) from public;
grant execute on function public.teaching_list_allocations(uuid, uuid, uuid, uuid, uuid, boolean) to authenticated;

-- Helper used above. Defines whether this stream should be included for
-- the caller in a stream-scoped view.
create or replace function public.ta_stream_allowed(
  p_stream_id uuid,
  p_stream_ids uuid[],
  p_actor uuid
)
returns boolean
language sql
immutable
as $$
  select
    cardinality(p_stream_ids) = 0
    or p_stream_id = any(p_stream_ids)
    or exists (
      select 1 from public.teaching_allocations ta
      where ta.stream_id = p_stream_id and ta.teacher_profile_id = p_actor and ta.is_active = true
    );
$$;

revoke all on function public.ta_stream_allowed(uuid, uuid[], uuid) from public;
grant execute on function public.ta_stream_allowed(uuid, uuid[], uuid) to authenticated;

-- Full picture for one stream: curriculum subjects + current allocations.
create or replace function public.teaching_get_stream_allocation_summary(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_stream_ids  uuid[];
  v_stream      record;
  v_subjects    jsonb;
  v_summary     jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  select s.id, s.name, s.grade_id, s.year_id, s.is_active,
         g.name as grade_name, g.sequence as grade_sequence,
         y.name as year_name, y.locked_at as year_locked_at
  into v_stream
  from public.academic_streams s
  join public.academic_grades g on g.id = s.grade_id
  join public.academic_years y on y.id = s.year_id
  where s.id = p_stream_id;

  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  -- Scope check: admin OR class teacher of this stream OR has an allocation here
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  if not v_is_admin
     and not (p_stream_id = any(v_stream_ids))
     and not exists (
       select 1 from public.teaching_allocations ta
       where ta.stream_id = p_stream_id and ta.teacher_profile_id = v_actor and ta.is_active = true
     ) then
    raise exception 'Not authorized for this stream' using errcode = '42501';
  end if;

  -- Curriculum for this stream's grade, joined with the allocation
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'subject_id', sg.subject_id,
      'code', subj.code,
      'name', subj.name,
      'color', subj.color,
      'is_academic', subj.is_academic,
      'suggested_periods', sg.periods_per_week_suggested,
      'is_optional', sg.is_optional,
      'allocation_id', ta.id,
      'teacher_profile_id', ta.teacher_profile_id,
      'teacher_name', s.full_name,
      'teacher_position', s.position,
      'periods_per_week', ta.periods_per_week,
      'is_active', coalesce(ta.is_active, false)
    ) order by subj.name)
    from public.subject_grades sg
    join public.subjects subj on subj.id = sg.subject_id
    left join public.teaching_allocations ta
      on ta.stream_id = p_stream_id and ta.subject_id = sg.subject_id and ta.is_active = true
    left join public.staff_records s on s.profile_id = ta.teacher_profile_id
    where sg.grade_id = v_stream.grade_id
      and subj.is_active = true
  ),
  '[]'::jsonb
  into v_subjects;

  -- Summary counts
  select jsonb_build_object(
    'total_subjects', jsonb_array_length(v_subjects),
    'assigned_count', (
      select count(*) from jsonb_array_elements(v_subjects) j
      where (j->>'allocation_id') is not null
    ),
    'total_periods_suggested', (
      select coalesce(sum((j->>'suggested_periods')::int), 0)
      from jsonb_array_elements(v_subjects) j
      where (j->>'is_optional')::boolean = false
    ),
    'total_periods_assigned', (
      select coalesce(sum((j->>'periods_per_week')::int), 0)
      from jsonb_array_elements(v_subjects) j
      where (j->>'allocation_id') is not null
    )
  )
  into v_summary;

  return jsonb_build_object(
    'stream', jsonb_build_object(
      'id', v_stream.id,
      'name', v_stream.name,
      'grade_id', v_stream.grade_id,
      'grade_name', v_stream.grade_name,
      'grade_sequence', v_stream.grade_sequence,
      'year_id', v_stream.year_id,
      'year_name', v_stream.year_name,
      'year_locked_at', v_stream.year_locked_at,
      'is_active', v_stream.is_active
    ),
    'subjects', v_subjects,
    'summary', v_summary
  );
end;
$$;

revoke all on function public.teaching_get_stream_allocation_summary(uuid) from public;
grant execute on function public.teaching_get_stream_allocation_summary(uuid) to authenticated;

-- All allocations for one teacher, grouped by stream, plus workload summary.
create or replace function public.teaching_get_teacher_allocations(p_teacher_profile_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_teacher     record;
  v_allocations jsonb;
  v_summary     jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  if p_teacher_profile_id <> v_actor then
    v_scope := public.identity_get_my_scope();
    v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
    if not v_is_admin
       and not public.has_permission(v_actor, 'teaching.workload.read_all') then
      raise exception 'Missing teaching.workload.read_all' using errcode = '42501';
    end if;
  end if;

  select s.profile_id, s.full_name, s.position, s.department,
         s.employee_number, s.is_active
  into v_teacher
  from public.staff_records s
  where s.profile_id = p_teacher_profile_id;

  if v_teacher.profile_id is null then
    raise exception 'Teacher not found' using errcode = '02000';
  end if;

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', ta.id,
      'stream_id', str.id,
      'stream_name', str.name,
      'grade_id', gr.id,
      'grade_name', gr.name,
      'grade_sequence', gr.sequence,
      'year_id', yr.id,
      'year_name', yr.name,
      'subject_id', subj.id,
      'subject_code', subj.code,
      'subject_name', subj.name,
      'subject_color', subj.color,
      'is_academic', subj.is_academic,
      'periods_per_week', ta.periods_per_week,
      'is_active', ta.is_active,
      'has_active_substitute', exists (
        select 1 from public.teaching_substitutes ts
        where ts.allocation_id = ta.id and ts.to_date >= current_date
      )
    ) order by gr.sequence, str.name, subj.name),
    '[]'::jsonb
  )
  into v_allocations
  from public.teaching_allocations ta
  join public.academic_streams str on str.id = ta.stream_id
  join public.academic_grades gr  on gr.id = str.grade_id
  join public.academic_years  yr  on yr.id = str.year_id
  join public.subjects subj on subj.id = ta.subject_id
  where ta.teacher_profile_id = p_teacher_profile_id and ta.is_active = true;

  select jsonb_build_object(
    'total_periods', coalesce(sum(ta.periods_per_week), 0),
    'allocation_count', count(*),
    'stream_count', count(distinct ta.stream_id),
    'subject_count', count(distinct ta.subject_id)
  )
  into v_summary
  from public.teaching_allocations ta
  where ta.teacher_profile_id = p_teacher_profile_id and ta.is_active = true;

  return jsonb_build_object(
    'teacher', jsonb_build_object(
      'profile_id', v_teacher.profile_id,
      'full_name', v_teacher.full_name,
      'position', v_teacher.position,
      'department', v_teacher.department,
      'employee_number', v_teacher.employee_number,
      'is_active', v_teacher.is_active
    ),
    'allocations', v_allocations,
    'summary', v_summary
  );
end;
$$;

revoke all on function public.teaching_get_teacher_allocations(uuid) from public;
grant execute on function public.teaching_get_teacher_allocations(uuid) to authenticated;

-- Single allocation detail (used by drawer).
create or replace function public.teaching_get_allocation(p_allocation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.allocation.read') then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'id', ta.id,
      'stream_id', str.id, 'stream_name', str.name,
      'grade_id', gr.id, 'grade_name', gr.name,
      'year_id', yr.id, 'year_name', yr.name, 'year_locked_at', yr.locked_at,
      'subject_id', subj.id, 'subject_code', subj.code, 'subject_name', subj.name,
      'subject_color', subj.color, 'is_academic', subj.is_academic,
      'teacher_profile_id', ta.teacher_profile_id, 'teacher_name', s.full_name,
      'teacher_position', s.position,
      'periods_per_week', ta.periods_per_week,
      'is_active', ta.is_active,
      'created_at', ta.created_at, 'updated_at', ta.updated_at,
      'teacher_total_periods', (
        select coalesce(sum(ta2.periods_per_week)::int, 0)
        from public.teaching_allocations ta2
        where ta2.teacher_profile_id = ta.teacher_profile_id and ta2.is_active = true
      ),
      'substitutes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', ts.id,
          'substitute_profile_id', ts.substitute_profile_id,
          'substitute_name', ss.full_name,
          'from_date', ts.from_date, 'to_date', ts.to_date,
          'skip_periods', ts.skip_periods,
          'reason', ts.reason
        ) order by ts.from_date desc)
        from public.teaching_substitutes ts
        join public.staff_records ss on ss.profile_id = ts.substitute_profile_id
        where ts.allocation_id = ta.id
      ), '[]'::jsonb)
    )
    from public.teaching_allocations ta
    join public.academic_streams str on str.id = ta.stream_id
    join public.academic_grades gr  on gr.id = str.grade_id
    join public.academic_years  yr  on yr.id = str.year_id
    join public.subjects subj on subj.id = ta.subject_id
    join public.staff_records s on s.profile_id = ta.teacher_profile_id
    where ta.id = p_allocation_id
  );
end;
$$;

revoke all on function public.teaching_get_allocation(uuid) from public;
grant execute on function public.teaching_get_allocation(uuid) to authenticated;

-- =============================================================================
-- 5. RPCs — Writes
-- =============================================================================

create or replace function public.teaching_create_allocation(
  p_stream_id          uuid,
  p_subject_id         uuid,
  p_teacher_profile_id uuid,
  p_periods_per_week   smallint
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor      uuid := auth.uid();
  v_year       record;
  v_stream     record;
  v_id         uuid;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.manage') then
    raise exception 'Missing teaching.allocation.manage' using errcode = '42501';
  end if;
  if p_periods_per_week is null or p_periods_per_week < 1 or p_periods_per_week > 40 then
    raise exception 'periods_per_week must be between 1 and 40' using errcode = '22023';
  end if;

  select s.id, s.year_id, s.grade_id, y.locked_at, g.name as grade_name, s.name as stream_name
  into v_stream
  from public.academic_streams s
  join public.academic_years y on y.id = s.year_id
  join public.academic_grades g on g.id = s.grade_id
  where s.id = p_stream_id;

  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;
  if v_stream.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  if not exists (select 1 from public.subjects where id = p_subject_id and is_active = true) then
    raise exception 'Subject not found or inactive' using errcode = '02000';
  end if;
  if not public.teaching_is_eligible_teacher(p_teacher_profile_id) then
    raise exception 'Teacher is not eligible (not active staff with teaching role)' using errcode = '22023';
  end if;

  insert into public.teaching_allocations
    (stream_id, subject_id, teacher_profile_id, periods_per_week, is_active)
  values
    (p_stream_id, p_subject_id, p_teacher_profile_id, p_periods_per_week, true)
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.allocation.created', v_actor, null, 'allocation:' || v_id::text,
    jsonb_build_object(
      'stream_id', p_stream_id,
      'subject_id', p_subject_id,
      'teacher_profile_id', p_teacher_profile_id,
      'periods_per_week', p_periods_per_week
    )
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object(
      'kind','allocation.created',
      'allocation_id',v_id,
      'stream_id', p_stream_id
    )::text
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_create_allocation(uuid, uuid, uuid, smallint) from public;
grant execute on function public.teaching_create_allocation(uuid, uuid, uuid, smallint) to authenticated;

create or replace function public.teaching_update_allocation(
  p_allocation_id uuid,
  p_patch         jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_alloc   record;
  v_year    record;
  v_new_teacher uuid;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.manage') then
    raise exception 'Missing teaching.allocation.manage' using errcode = '42501';
  end if;

  select ta.*, y.locked_at
  into v_alloc
  from public.teaching_allocations ta
  join public.academic_streams s on s.id = ta.stream_id
  join public.academic_years y on y.id = s.year_id
  where ta.id = p_allocation_id;

  if v_alloc.id is null then
    raise exception 'Allocation not found' using errcode = '02000';
  end if;
  if v_alloc.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  v_new_teacher := coalesce(
    nullif(p_patch->>'teacher_profile_id','')::uuid,
    v_alloc.teacher_profile_id
  );
  if v_new_teacher <> v_alloc.teacher_profile_id
     and not public.teaching_is_eligible_teacher(v_new_teacher) then
    raise exception 'New teacher is not eligible' using errcode = '22023';
  end if;

  update public.teaching_allocations set
    teacher_profile_id = v_new_teacher,
    periods_per_week   = coalesce((p_patch->>'periods_per_week')::smallint, periods_per_week)
  where id = p_allocation_id;

  perform public.fn_permission_audit(
    'teaching.allocation.updated', v_actor, null, 'allocation:' || p_allocation_id::text,
    jsonb_build_object('patch_keys', (select jsonb_agg(k) from jsonb_object_keys(p_patch) k))
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind','allocation.updated','allocation_id',p_allocation_id)::text
  );
end;
$$;

revoke all on function public.teaching_update_allocation(uuid, jsonb) from public;
grant execute on function public.teaching_update_allocation(uuid, jsonb) to authenticated;

create or replace function public.teaching_set_allocation_active(
  p_allocation_id uuid,
  p_is_active     boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_alloc record;
  v_locked timestamptz;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.manage') then
    raise exception 'Missing teaching.allocation.manage' using errcode = '42501';
  end if;

  select ta.*, y.locked_at into v_alloc
  from public.teaching_allocations ta
  join public.academic_streams s on s.id = ta.stream_id
  join public.academic_years y on y.id = s.year_id
  where ta.id = p_allocation_id;

  if v_alloc.id is null then
    raise exception 'Allocation not found' using errcode = '02000';
  end if;
  if v_alloc.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  update public.teaching_allocations set is_active = p_is_active where id = p_allocation_id;

  perform public.fn_permission_audit(
    'teaching.allocation.toggled', v_actor, null, 'allocation:' || p_allocation_id::text,
    jsonb_build_object('is_active', p_is_active)
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind',
      case when p_is_active then 'allocation.reactivated' else 'allocation.deactivated' end,
      'allocation_id', p_allocation_id
    )::text
  );
end;
$$;

revoke all on function public.teaching_set_allocation_active(uuid, boolean) from public;
grant execute on function public.teaching_set_allocation_active(uuid, boolean) to authenticated;

-- Bulk allocate: one transaction, N subjects for one stream.
-- Rows: [{subject_id, teacher_profile_id, periods_per_week}]
-- Upserts: existing rows are updated (teacher/periods), missing rows are
-- inserted. Rows not in the payload stay untouched.
create or replace function public.teaching_bulk_allocate(
  p_stream_id uuid,
  p_rows      jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_locked   timestamptz;
  v_row      record;
  v_created  int := 0;
  v_updated  int := 0;
  v_failed   jsonb := '[]'::jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.manage') then
    raise exception 'Missing teaching.allocation.manage' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows must be a JSON array' using errcode = '22023';
  end if;

  select y.locked_at into v_locked
  from public.academic_streams s
  join public.academic_years y on y.id = s.year_id
  where s.id = p_stream_id;
  if not found then
    raise exception 'Stream not found' using errcode = '02000';
  end if;
  if v_locked is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  for v_row in
    select * from jsonb_to_recordset(p_rows) as x(
      subject_id uuid,
      teacher_profile_id uuid,
      periods_per_week smallint
    )
  loop
    begin
      if v_row.periods_per_week is null or v_row.periods_per_week < 1 then
        raise exception 'periods_per_week is required' using errcode = '22023';
      end if;
      if not public.teaching_is_eligible_teacher(v_row.teacher_profile_id) then
        raise exception 'Teacher not eligible: %', v_row.teacher_profile_id using errcode = '22023';
      end if;

      if exists (
        select 1 from public.teaching_allocations
        where stream_id = p_stream_id and subject_id = v_row.subject_id and is_active = true
      ) then
        update public.teaching_allocations
        set teacher_profile_id = v_row.teacher_profile_id,
            periods_per_week   = v_row.periods_per_week
        where stream_id = p_stream_id and subject_id = v_row.subject_id and is_active = true;
        v_updated := v_updated + 1;
      else
        insert into public.teaching_allocations
          (stream_id, subject_id, teacher_profile_id, periods_per_week, is_active)
        values
          (p_stream_id, v_row.subject_id, v_row.teacher_profile_id, v_row.periods_per_week, true);
        v_created := v_created + 1;
      end if;
    exception when others then
      v_failed := v_failed || jsonb_build_array(jsonb_build_object(
        'subject_id', v_row.subject_id,
        'error', sqlerrm
      ));
    end;
  end loop;

  perform public.fn_permission_audit(
    'teaching.allocation.bulk_allocated', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('created', v_created, 'updated', v_updated, 'failed', jsonb_array_length(v_failed))
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind','allocation.bulk_allocated','stream_id',p_stream_id)::text
  );

  return jsonb_build_object(
    'created', v_created,
    'updated', v_updated,
    'failed', v_failed
  );
end;
$$;

revoke all on function public.teaching_bulk_allocate(uuid, jsonb) from public;
grant execute on function public.teaching_bulk_allocate(uuid, jsonb) to authenticated;

-- Clone allocations from one year to another. Matches streams by (grade_id, name).
-- Skips: stream not found in target, subject deactivated, teacher no longer
-- active staff, or an active allocation already exists.
create or replace function public.teaching_clone_allocations(
  p_from_year_id uuid,
  p_to_year_id   uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_to_locked timestamptz;
  v_src       record;
  v_target_stream uuid;
  v_cloned    int := 0;
  v_skipped   jsonb := '[]'::jsonb;
begin
  if not public.has_permission(v_actor, 'teaching.allocation.manage') then
    raise exception 'Missing teaching.allocation.manage' using errcode = '42501';
  end if;
  if p_from_year_id = p_to_year_id then
    raise exception 'Source and target years must differ' using errcode = '22023';
  end if;

  select locked_at into v_to_locked from public.academic_years where id = p_to_year_id;
  if not found then
    raise exception 'Target year not found' using errcode = '02000';
  end if;
  if v_to_locked is not null then
    raise exception 'Target year is locked' using errcode = '42501';
  end if;

  for v_src in
    select ta.id, ta.subject_id, ta.teacher_profile_id, ta.periods_per_week,
           s.name as stream_name, s.grade_id, subj.name as subject_name, subj.is_active as subject_active
    from public.teaching_allocations ta
    join public.academic_streams s on s.id = ta.stream_id
    join public.subjects subj on subj.id = ta.subject_id
    where s.year_id = p_from_year_id and ta.is_active = true
  loop
    select s.id into v_target_stream
    from public.academic_streams s
    where s.year_id = p_to_year_id
      and s.grade_id = v_src.grade_id
      and s.name = v_src.stream_name
      and s.is_active = true;

    if v_target_stream is null then
      v_skipped := v_skipped || jsonb_build_array(jsonb_build_object(
        'reason','stream not found in target year',
        'subject_name', v_src.subject_name,
        'stream_name', v_src.stream_name
      ));
      continue;
    end if;

    if not v_src.subject_active then
      v_skipped := v_skipped || jsonb_build_array(jsonb_build_object(
        'reason','subject inactive',
        'subject_name', v_src.subject_name,
        'stream_name', v_src.stream_name
      ));
      continue;
    end if;

    if not public.teaching_is_eligible_teacher(v_src.teacher_profile_id) then
      v_skipped := v_skipped || jsonb_build_array(jsonb_build_object(
        'reason','teacher not active',
        'subject_name', v_src.subject_name,
        'stream_name', v_src.stream_name
      ));
      continue;
    end if;

    if exists (
      select 1 from public.teaching_allocations
      where stream_id = v_target_stream and subject_id = v_src.subject_id and is_active = true
    ) then
      v_skipped := v_skipped || jsonb_build_array(jsonb_build_object(
        'reason','allocation already exists',
        'subject_name', v_src.subject_name,
        'stream_name', v_src.stream_name
      ));
      continue;
    end if;

    insert into public.teaching_allocations
      (stream_id, subject_id, teacher_profile_id, periods_per_week, is_active)
    values
      (v_target_stream, v_src.subject_id, v_src.teacher_profile_id, v_src.periods_per_week, true);

    v_cloned := v_cloned + 1;
  end loop;

  perform public.fn_permission_audit(
    'teaching.allocation.cloned', v_actor, null,
    format('year:%s→%s', p_from_year_id, p_to_year_id),
    jsonb_build_object('cloned', v_cloned, 'skipped', jsonb_array_length(v_skipped))
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind','allocation.cloned','from_year',p_from_year_id,'to_year',p_to_year_id)::text
  );

  return jsonb_build_object('cloned', v_cloned, 'skipped', v_skipped);
end;
$$;

revoke all on function public.teaching_clone_allocations(uuid, uuid) from public;
grant execute on function public.teaching_clone_allocations(uuid, uuid) to authenticated;

-- =============================================================================
-- 6. Realtime
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'teaching_allocations'
  ) then
    alter publication supabase_realtime add table public.teaching_allocations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'teaching_substitutes'
  ) then
    alter publication supabase_realtime add table public.teaching_substitutes;
  end if;
end $$;