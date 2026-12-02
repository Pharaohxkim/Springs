-- 0026_teaching_workload_substitutes.sql — Domain 3 Part 3.2B
-- Owner: Domain 3 freeze contract
-- Depends on: 0001–0025.
--
-- Adds:
--   • teaching_list_teacher_workload() — full admin workload dashboard
--   • 5 substitute RPCs
--   • teaching_profile_is_teaching(profile_id) — slot pre-check helper
--   • Extends teaching_events pg_notify channel with workload/substitute kinds
--
-- No new tables. teaching_substitutes was created in 0023; this migration
-- fills in the RPC surface.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.teaching_substitutes') is null then
    raise exception 'Part 3.2A missing: teaching_substitutes';
  end if;
end $$;

-- =============================================================================
-- 1. Workload dashboard RPC
-- =============================================================================

create or replace function public.teaching_list_teacher_workload()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_scope jsonb;
  v_is_admin boolean;
begin
  if not public.has_permission(v_actor, 'teaching.workload.read_all') then
    raise exception 'Missing teaching.workload.read_all' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  if not v_is_admin and not public.has_permission(v_actor, 'teaching.workload.read_all') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profile_id', sr.profile_id,
      'staff_record_id', sr.id,
      'full_name', sr.full_name,
      'position', sr.position,
      'department', sr.department,
      'employee_number', sr.employee_number,
      'is_active', sr.is_active,
      'total_periods', coalesce((
        select sum(ta.periods_per_week)::int
        from public.teaching_allocations ta
        where ta.teacher_profile_id = sr.profile_id and ta.is_active = true
      ), 0),
      'allocation_count', coalesce((
        select count(*)::int
        from public.teaching_allocations ta
        where ta.teacher_profile_id = sr.profile_id and ta.is_active = true
      ), 0),
      'stream_count', coalesce((
        select count(distinct ta.stream_id)::int
        from public.teaching_allocations ta
        where ta.teacher_profile_id = sr.profile_id and ta.is_active = true
      ), 0),
      'subject_count', coalesce((
        select count(distinct ta.subject_id)::int
        from public.teaching_allocations ta
        where ta.teacher_profile_id = sr.profile_id and ta.is_active = true
      ), 0),
      'class_teacher_of', coalesce((
        select jsonb_agg(jsonb_build_object(
          'stream_id', s.id,
          'stream_name', s.name,
          'grade_name', g.name,
          'grade_sequence', g.sequence
        ) order by g.sequence, s.name)
        from public.academic_streams s
        join public.academic_grades g on g.id = s.grade_id
        where s.class_teacher_id = sr.profile_id and s.is_active = true
      ), '[]'::jsonb),
      'active_substitute_assignments', coalesce((
        select count(*)::int
        from public.teaching_substitutes ts
        where ts.substitute_profile_id = sr.profile_id
          and ts.from_date <= current_date
          and ts.to_date >= current_date
      ), 0),
      'substitute_covered', coalesce((
        select count(*)::int
        from public.teaching_substitutes ts
        join public.teaching_allocations ta on ta.id = ts.allocation_id
        where ta.teacher_profile_id = sr.profile_id
          and ts.from_date <= current_date
          and ts.to_date >= current_date
      ), 0)
    ) order by sr.full_name)
    from public.staff_records sr
    where sr.is_active = true
      and public.teaching_is_eligible_teacher(sr.profile_id)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_teacher_workload() from public;
grant execute on function public.teaching_list_teacher_workload() to authenticated;

-- =============================================================================
-- 2. Slot pre-check helper
-- =============================================================================

create or replace function public.teaching_profile_is_teaching(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.teaching_allocations
    where teacher_profile_id = p_profile_id and is_active = true
  );
$$;

revoke all on function public.teaching_profile_is_teaching(uuid) from public;
grant execute on function public.teaching_profile_is_teaching(uuid) to authenticated;

-- =============================================================================
-- 3. Substitute RPCs
-- =============================================================================

create or replace function public.teaching_list_substitute_candidates(p_allocation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_allocation record;
begin
  if not (
    public.has_permission(v_actor, 'teaching.allocation.substitute')
    or public.has_permission(v_actor, 'teaching.allocation.manage')
  ) then
    raise exception 'Missing teaching.allocation.substitute' using errcode = '42501';
  end if;

  select ta.teacher_profile_id, ta.stream_id, ta.subject_id
  into v_allocation
  from public.teaching_allocations ta
  where ta.id = p_allocation_id and ta.is_active = true;

  if v_allocation.teacher_profile_id is null then
    raise exception 'Allocation not found or inactive' using errcode = '02000';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profile_id', sr.profile_id,
      'full_name', sr.full_name,
      'position', sr.position,
      'department', sr.department,
      'total_periods', coalesce((
        select sum(ta2.periods_per_week)::int
        from public.teaching_allocations ta2
        where ta2.teacher_profile_id = sr.profile_id and ta2.is_active = true
      ), 0),
      'allocations_count', coalesce((
        select count(*)::int
        from public.teaching_allocations ta3
        where ta3.teacher_profile_id = sr.profile_id and ta3.is_active = true
      ), 0)
    ) order by sr.full_name)
    from public.staff_records sr
    where sr.is_active = true
      and public.teaching_is_eligible_teacher(sr.profile_id)
      and sr.profile_id <> v_allocation.teacher_profile_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_substitute_candidates(uuid) from public;
grant execute on function public.teaching_list_substitute_candidates(uuid) to authenticated;

create or replace function public.teaching_create_substitute(
  p_allocation_id         uuid,
  p_substitute_profile_id uuid,
  p_from_date             date,
  p_to_date               date,
  p_skip_periods          smallint[] default '{}'::smallint[],
  p_reason                text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_allocation record;
  v_overlap_count int;
  v_id uuid;
  v_from date := coalesce(p_from_date, current_date);
  v_to date := coalesce(p_to_date, current_date + 7);
begin
  if not (
    public.has_permission(v_actor, 'teaching.allocation.substitute')
    or public.has_permission(v_actor, 'teaching.allocation.manage')
  ) then
    raise exception 'Missing teaching.allocation.substitute' using errcode = '42501';
  end if;
  if v_from > v_to then
    raise exception 'from_date must be <= to_date' using errcode = '22023';
  end if;
  if v_from < current_date - interval '90 days' then
    raise exception 'from_date is more than 90 days in the past' using errcode = '22023';
  end if;
  if v_to > current_date + interval '365 days' then
    raise exception 'to_date is more than 1 year in the future' using errcode = '22023';
  end if;

  select ta.id, ta.teacher_profile_id, s.year_id, y.locked_at
  into v_allocation
  from public.teaching_allocations ta
  join public.academic_streams s on s.id = ta.stream_id
  join public.academic_years y on y.id = s.year_id
  where ta.id = p_allocation_id and ta.is_active = true;

  if v_allocation.id is null then
    raise exception 'Allocation not found or inactive' using errcode = '02000';
  end if;
  if v_allocation.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  if p_substitute_profile_id = v_allocation.teacher_profile_id then
    raise exception 'Substitute cannot be the primary teacher of this allocation'
      using errcode = '22023';
  end if;
  if not public.teaching_is_eligible_teacher(p_substitute_profile_id) then
    raise exception 'Substitute is not eligible (not active staff with teaching role)'
      using errcode = '22023';
  end if;

  -- Prevent overlapping substitutes on the same allocation
  select count(*) into v_overlap_count
  from public.teaching_substitutes ts
  where ts.allocation_id = p_allocation_id
    and ts.from_date <= v_to
    and ts.to_date >= v_from;

  if v_overlap_count > 0 then
    raise exception 'An existing substitute overlaps this date range for the same allocation'
      using errcode = '22023';
  end if;

  insert into public.teaching_substitutes (
    allocation_id, substitute_profile_id, from_date, to_date, skip_periods, reason, created_by
  ) values (
    p_allocation_id, p_substitute_profile_id, v_from, v_to,
    coalesce(p_skip_periods, '{}'::smallint[]),
    nullif(trim(coalesce(p_reason,'')), ''),
    v_actor
  )
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.substitute.created', v_actor, p_substitute_profile_id,
    'substitute:' || v_id::text,
    jsonb_build_object(
      'allocation_id', p_allocation_id,
      'from_date', v_from,
      'to_date', v_to
    )
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object(
      'kind', 'substitute.created',
      'substitute_id', v_id,
      'allocation_id', p_allocation_id
    )::text
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_create_substitute(uuid, uuid, date, date, smallint[], text) from public;
grant execute on function public.teaching_create_substitute(uuid, uuid, date, date, smallint[], text) to authenticated;

create or replace function public.teaching_list_substitutes(
  p_active_only boolean default false,
  p_from_date   date    default null,
  p_to_date     date    default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not (
    public.has_permission(v_actor, 'teaching.allocation.read')
    or public.has_permission(v_actor, 'teaching.allocation.substitute')
  ) then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', ts.id,
      'allocation_id', ta.id,
      'stream_id', s.id,
      'stream_name', s.name,
      'grade_name', g.name,
      'year_name', y.name,
      'subject_id', sub.id,
      'subject_name', sub.name,
      'subject_code', sub.code,
      'subject_color', sub.color,
      'primary_teacher_profile_id', ta.teacher_profile_id,
      'primary_teacher_name', psr.full_name,
      'substitute_profile_id', ts.substitute_profile_id,
      'substitute_name', ssr.full_name,
      'from_date', ts.from_date,
      'to_date', ts.to_date,
      'skip_periods', ts.skip_periods,
      'reason', ts.reason,
      'created_at', ts.created_at,
      'is_active', ts.from_date <= current_date and ts.to_date >= current_date,
      'is_upcoming', ts.from_date > current_date,
      'is_past', ts.to_date < current_date
    ) order by ts.from_date desc)
    from public.teaching_substitutes ts
    join public.teaching_allocations ta on ta.id = ts.allocation_id
    join public.academic_streams s on s.id = ta.stream_id
    join public.academic_grades  g on g.id = s.grade_id
    join public.academic_years   y on y.id = s.year_id
    join public.subjects       sub on sub.id = ta.subject_id
    join public.staff_records  psr on psr.profile_id = ta.teacher_profile_id
    join public.staff_records  ssr on ssr.profile_id = ts.substitute_profile_id
    where
      (p_active_only = false or (ts.from_date <= current_date and ts.to_date >= current_date))
      and (p_from_date is null or ts.to_date >= p_from_date)
      and (p_to_date   is null or ts.from_date <= p_to_date)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_substitutes(boolean, date, date) from public;
grant execute on function public.teaching_list_substitutes(boolean, date, date) to authenticated;

create or replace function public.teaching_get_substitute(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not (
    public.has_permission(v_actor, 'teaching.allocation.read')
    or public.has_permission(v_actor, 'teaching.allocation.substitute')
  ) then
    raise exception 'Missing teaching.allocation.read' using errcode = '42501';
  end if;

  return (
    select jsonb_build_object(
      'id', ts.id,
      'allocation_id', ta.id,
      'stream_id', s.id,
      'stream_name', s.name,
      'grade_name', g.name,
      'year_name', y.name,
      'subject_name', sub.name,
      'subject_code', sub.code,
      'subject_color', sub.color,
      'primary_teacher_profile_id', ta.teacher_profile_id,
      'primary_teacher_name', psr.full_name,
      'substitute_profile_id', ts.substitute_profile_id,
      'substitute_name', ssr.full_name,
      'from_date', ts.from_date,
      'to_date', ts.to_date,
      'skip_periods', ts.skip_periods,
      'reason', ts.reason,
      'created_at', ts.created_at
    )
    from public.teaching_substitutes ts
    join public.teaching_allocations ta on ta.id = ts.allocation_id
    join public.academic_streams s on s.id = ta.stream_id
    join public.academic_grades  g on g.id = s.grade_id
    join public.academic_years   y on y.id = s.year_id
    join public.subjects       sub on sub.id = ta.subject_id
    join public.staff_records  psr on psr.profile_id = ta.teacher_profile_id
    join public.staff_records  ssr on ssr.profile_id = ts.substitute_profile_id
    where ts.id = p_id
  );
end;
$$;

revoke all on function public.teaching_get_substitute(uuid) from public;
grant execute on function public.teaching_get_substitute(uuid) to authenticated;

create or replace function public.teaching_delete_substitute(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_record record;
begin
  if not (
    public.has_permission(v_actor, 'teaching.allocation.substitute')
    or public.has_permission(v_actor, 'teaching.allocation.manage')
  ) then
    raise exception 'Missing teaching.allocation.substitute' using errcode = '42501';
  end if;

  select ts.*, ta.stream_id
  into v_record
  from public.teaching_substitutes ts
  join public.teaching_allocations ta on ta.id = ts.allocation_id
  where ts.id = p_id;

  if v_record.id is null then
    raise exception 'Substitute not found' using errcode = '02000';
  end if;

  delete from public.teaching_substitutes where id = p_id;

  perform public.fn_permission_audit(
    'teaching.substitute.deleted', v_actor, v_record.substitute_profile_id,
    'substitute:' || p_id::text,
    jsonb_build_object('allocation_id', v_record.allocation_id)
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind', 'substitute.deleted', 'substitute_id', p_id)::text
  );
end;
$$;

revoke all on function public.teaching_delete_substitute(uuid) from public;
grant execute on function public.teaching_delete_substitute(uuid) to authenticated;