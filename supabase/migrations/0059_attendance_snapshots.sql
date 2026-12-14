-- 0037_attendance_snapshots.sql — Domain 5 Part 5.4
-- Owner: Domain 5 freeze contract
-- Depends on: 0001–0036.
--
-- Adds:
--   • attendance_snapshot_readiness(term_id)          — pre-publish checks
--   • attendance_publish_term_snapshot(term_id)       — builds snapshots
--   • attendance_list_snapshots(term_id)              — version list
--   • attendance_get_snapshot_version(term_id, v)     — per-version detail
--   • attendance_get_snapshot(student_id, term_id)    — single student snapshot
--
-- Resolves D-26: attendance_snapshots.payload read by Domain 10.

do $$
begin
  if to_regclass('public.attendance_snapshots') is null then
    raise exception 'Part 5.1 missing: attendance_snapshots';
  end if;
  if to_regclass('public.student_stream_history') is null then
    raise exception 'Domain 2 missing: student_stream_history';
  end if;
end $$;

-- =============================================================================
-- 1. Readiness
-- =============================================================================

create or replace function public.attendance_snapshot_readiness(p_term_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor        uuid := auth.uid();
  v_total        int;
  v_submitted    int;
  v_in_progress  int;
  v_reopened     int;
  v_current_ver  int;
  v_students     int;
  v_last_pub     timestamptz;
begin
  if not public.has_permission(v_actor, 'attendance.snapshot.publish') then
    raise exception 'Missing attendance.snapshot.publish' using errcode = '42501';
  end if;
  if not exists (select 1 from public.academic_terms where id = p_term_id) then
    raise exception 'Term not found' using errcode = '02000';
  end if;

  select
    count(*),
    count(*) filter (where status = 'submitted'),
    count(*) filter (where status = 'in_progress'),
    count(*) filter (where status = 'reopened')
  into v_total, v_submitted, v_in_progress, v_reopened
  from public.attendance_registers
  where term_id = p_term_id;

  select coalesce(max(version_number), 0)
  into v_current_ver
  from public.attendance_snapshots
  where term_id = p_term_id;

  select count(*), max(published_at)
  into v_students, v_last_pub
  from public.attendance_snapshots
  where term_id = p_term_id and version_number = v_current_ver;

  return jsonb_build_object(
    'term_id', p_term_id,
    'total_registers', v_total,
    'submitted_registers', v_submitted,
    'in_progress_registers', v_in_progress,
    'reopened_registers', v_reopened,
    'all_submitted', v_total > 0 and v_submitted = v_total,
    'has_registers', v_total > 0,
    'current_version', v_current_ver,
    'current_version_student_count', v_students,
    'current_version_published_at', v_last_pub,
    'next_version_number', v_current_ver + 1
  );
end;
$$;

revoke all on function public.attendance_snapshot_readiness(uuid) from public;
grant execute on function public.attendance_snapshot_readiness(uuid) to authenticated;

-- =============================================================================
-- 2. Publish
-- =============================================================================

create or replace function public.attendance_publish_term_snapshot(p_term_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor         uuid := auth.uid();
  v_term          record;
  v_next_version  int;
  v_students_done int := 0;
  v_students_skipped int := 0;
  v_student       record;
  v_present       int;
  v_absent        int;
  v_late          int;
  v_total         int;
  v_pct           numeric;
  v_stream_id     uuid;
  v_payload       jsonb;
  v_monthly       jsonb;
  v_reasons       jsonb;
  v_daily_trail   jsonb;
begin
  if not public.has_permission(v_actor, 'attendance.snapshot.publish') then
    raise exception 'Missing attendance.snapshot.publish' using errcode = '42501';
  end if;

  select * into v_term from public.academic_terms where id = p_term_id;
  if v_term.id is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;

  if not exists (
    select 1 from public.attendance_registers
    where term_id = p_term_id and status = 'submitted'
  ) then
    raise exception 'No submitted registers for this term — submit at least one register first'
      using errcode = '22023';
  end if;

  select coalesce(max(version_number), 0) + 1
  into v_next_version
  from public.attendance_snapshots
  where term_id = p_term_id;

  for v_student in
    select distinct am.student_id, s.full_name, s.admission_number
    from public.attendance_registers ar
    join public.attendance_marks am on am.register_id = ar.id
    join public.students s on s.id = am.student_id
    where ar.term_id = p_term_id and ar.status = 'submitted'
  loop
    select
      count(*) filter (where am.status = 'present'),
      count(*) filter (where am.status = 'absent'),
      count(*) filter (where am.status = 'late'),
      count(*)
    into v_present, v_absent, v_late, v_total
    from public.attendance_registers ar
    join public.attendance_marks am on am.register_id = ar.id
    where am.student_id = v_student.student_id
      and ar.term_id = p_term_id
      and ar.status = 'submitted';

    if v_total = 0 then
      continue;
    end if;

    v_pct := round(((v_present + v_late)::numeric / v_total) * 100, 2);

    select coalesce(
      s.current_stream_id,
      (select stream_id from public.student_stream_history
       where student_id = s.id
       order by started_on desc
       limit 1)
    ) into v_stream_id
    from public.students s where s.id = v_student.student_id;

    if v_stream_id is null then
      v_students_skipped := v_students_skipped + 1;
      continue;
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
      'month', m,
      'present', p,
      'absent', a,
      'late', l,
      'total', t
    ) order by m), '[]'::jsonb)
    into v_monthly
    from (
      select
        to_char(ar.register_date, 'YYYY-MM') as m,
        count(*) filter (where am.status = 'present')::int as p,
        count(*) filter (where am.status = 'absent')::int as a,
        count(*) filter (where am.status = 'late')::int as l,
        count(*)::int as t
      from public.attendance_registers ar
      join public.attendance_marks am on am.register_id = ar.id
      where am.student_id = v_student.student_id
        and ar.term_id = p_term_id
        and ar.status = 'submitted'
      group by 1
    ) x;

    select coalesce(jsonb_agg(jsonb_build_object(
      'reason', reason,
      'count', cnt
    ) order by cnt desc), '[]'::jsonb)
    into v_reasons
    from (
      select coalesce(nullif(trim(am.reason), ''), '(no reason)') as reason,
             count(*)::int as cnt
      from public.attendance_registers ar
      join public.attendance_marks am on am.register_id = ar.id
      where am.student_id = v_student.student_id
        and ar.term_id = p_term_id
        and ar.status = 'submitted'
        and am.status = 'absent'
      group by 1
    ) r;

    select coalesce(jsonb_agg(jsonb_build_object(
      'date', ar.register_date,
      'status', am.status
    ) order by ar.register_date), '[]'::jsonb)
    into v_daily_trail
    from public.attendance_registers ar
    join public.attendance_marks am on am.register_id = ar.id
    where am.student_id = v_student.student_id
      and ar.term_id = p_term_id
      and ar.status = 'submitted';

    v_payload := jsonb_build_object(
      'term', jsonb_build_object(
        'id', v_term.id,
        'name', v_term.name,
        'start_date', v_term.start_date,
        'end_date', v_term.end_date
      ),
      'student', jsonb_build_object(
        'id', v_student.student_id,
        'full_name', v_student.full_name,
        'admission_number', v_student.admission_number
      ),
      'stream', jsonb_build_object('id', v_stream_id),
      'monthly', v_monthly,
      'reasons', v_reasons,
      'daily_trail', v_daily_trail
    );

    insert into public.attendance_snapshots (
      term_id, student_id, stream_id, version_number,
      present_days, absent_days, late_days, total_school_days,
      percentage, payload, published_by
    ) values (
      p_term_id, v_student.student_id, v_stream_id, v_next_version,
      v_present, v_absent, v_late, v_total,
      v_pct, v_payload, v_actor
    );

    v_students_done := v_students_done + 1;
  end loop;

  perform public.fn_permission_audit(
    'attendance.snapshot.published', v_actor, null, 'term:' || p_term_id::text,
    jsonb_build_object(
      'version_number', v_next_version,
      'student_count', v_students_done,
      'skipped', v_students_skipped
    )
  );

  perform pg_notify(
    'attendance_events',
    jsonb_build_object(
      'kind', 'attendance.snapshot_published',
      'term_id', p_term_id,
      'version_number', v_next_version,
      'student_count', v_students_done
    )::text
  );

  return jsonb_build_object(
    'term_id', p_term_id,
    'version_number', v_next_version,
    'student_count', v_students_done,
    'skipped', v_students_skipped
  );
end;
$$;

revoke all on function public.attendance_publish_term_snapshot(uuid) from public;
grant execute on function public.attendance_publish_term_snapshot(uuid) to authenticated;

-- =============================================================================
-- 3. List snapshot versions
-- =============================================================================

create or replace function public.attendance_list_snapshots(p_term_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'attendance.snapshot.read') then
    raise exception 'Missing attendance.snapshot.read' using errcode = '42501';
  end if;

  return (
    with versions as (
      select
        version_number,
        max(published_at) as published_at,
        (array_agg(published_by order by published_at desc))[1] as published_by,
        count(*)::int as student_count,
        round(avg(percentage), 2) as average_percentage
      from public.attendance_snapshots
      where term_id = p_term_id
      group by version_number
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'version_number', v.version_number,
      'published_at', v.published_at,
      'published_by_name', ip.full_name,
      'student_count', v.student_count,
      'average_percentage', v.average_percentage
    ) order by v.version_number desc), '[]'::jsonb)
    from versions v
    left join public.identity_profiles ip on ip.id = v.published_by
  );
end;
$$;

revoke all on function public.attendance_list_snapshots(uuid) from public;
grant execute on function public.attendance_list_snapshots(uuid) to authenticated;

-- =============================================================================
-- 4. Get snapshot version detail
-- =============================================================================

create or replace function public.attendance_get_snapshot_version(
  p_term_id        uuid,
  p_version_number int
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_students jsonb;
  v_pub_at   timestamptz;
  v_pub_by   text;
begin
  if not public.has_permission(v_actor, 'attendance.snapshot.read') then
    raise exception 'Missing attendance.snapshot.read' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'student_id', sn.student_id,
    'full_name', s.full_name,
    'admission_number', s.admission_number,
    'stream_name', str.name,
    'grade_name', gr.name,
    'present_days', sn.present_days,
    'absent_days', sn.absent_days,
    'late_days', sn.late_days,
    'total_school_days', sn.total_school_days,
    'percentage', sn.percentage
  ) order by s.full_name), '[]'::jsonb),
  max(sn.published_at),
  (select full_name from public.identity_profiles where id = (array_agg(sn.published_by order by sn.published_at desc))[1])
  into v_students, v_pub_at, v_pub_by
  from public.attendance_snapshots sn
  join public.students s on s.id = sn.student_id
  left join public.academic_streams str on str.id = sn.stream_id
  left join public.academic_grades gr on gr.id = str.grade_id
  where sn.term_id = p_term_id and sn.version_number = p_version_number;

  return jsonb_build_object(
    'term_id', p_term_id,
    'version_number', p_version_number,
    'published_at', v_pub_at,
    'published_by_name', v_pub_by,
    'students', v_students
  );
end;
$$;

revoke all on function public.attendance_get_snapshot_version(uuid, int) from public;
grant execute on function public.attendance_get_snapshot_version(uuid, int) to authenticated;

-- =============================================================================
-- 5. Get single student snapshot
-- =============================================================================

create or replace function public.attendance_get_snapshot(
  p_student_id uuid,
  p_term_id    uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_scope    jsonb;
  v_is_admin boolean;
  v_allowed  boolean := false;
  v_snapshot record;
begin
  if not public.has_permission(v_actor, 'attendance.snapshot.read') then
    raise exception 'Missing attendance.snapshot.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  if v_is_admin then v_allowed := true; end if;

  if not v_allowed and exists (
    select 1 from public.students where id = p_student_id and profile_id = v_actor
  ) then v_allowed := true; end if;

  if not v_allowed and exists (
    select 1 from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = p_student_id and g.profile_id = v_actor and g.deleted_at is null
  ) then v_allowed := true; end if;

  if not v_allowed and exists (
    select 1 from public.students s
    join public.academic_streams str on str.id = s.current_stream_id
    where s.id = p_student_id
      and (str.class_teacher_id = v_actor
        or exists (
          select 1 from public.teaching_allocations ta
          where ta.stream_id = str.id and ta.teacher_profile_id = v_actor and ta.is_active = true
        ))
  ) then v_allowed := true; end if;

  if not v_allowed then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select * into v_snapshot
  from public.attendance_snapshots
  where student_id = p_student_id and term_id = p_term_id
  order by version_number desc
  limit 1;

  if v_snapshot.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'term_id', p_term_id,
    'student_id', p_student_id,
    'version_number', v_snapshot.version_number,
    'present_days', v_snapshot.present_days,
    'absent_days', v_snapshot.absent_days,
    'late_days', v_snapshot.late_days,
    'total_school_days', v_snapshot.total_school_days,
    'percentage', v_snapshot.percentage,
    'published_at', v_snapshot.published_at,
    'payload', v_snapshot.payload
  );
end;
$$;

revoke all on function public.attendance_get_snapshot(uuid, uuid) from public;
grant execute on function public.attendance_get_snapshot(uuid, uuid) to authenticated;