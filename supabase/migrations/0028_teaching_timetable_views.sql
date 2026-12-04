-- 0026_teaching_timetable_views.sql — Domain 3 Part 3.3B
-- Owner: Domain 3 freeze contract
-- Depends on: 0001–0025.
--
-- Adds:
--   • identity_get_my_scope() — bug fix (union class-teacher streams + subject-teacher streams)
--   • 5 read RPCs for published timetable views:
--     teaching_get_stream_timetable, teaching_get_teacher_timetable,
--     teaching_get_my_timetable, teaching_get_stream_timetable_history,
--     teaching_get_version_slots

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.timetable_slots') is null then
    raise exception 'Part 3.3A missing: timetable_slots';
  end if;
end $$;

-- =============================================================================
-- 1. Phase N bug fix — identity_get_my_scope stream_ids union
-- =============================================================================

create or replace function public.identity_get_my_scope()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor               uuid := auth.uid();
  v_is_admin            boolean := false;
  v_class_stream_ids    uuid[]  := '{}';
  v_subject_stream_ids  uuid[]  := '{}';
  v_stream_ids          uuid[]  := '{}';
  v_student_ids         uuid[]  := '{}';
  v_subject_ids         uuid[]  := '{}';
  v_staff_record_id     uuid;
  v_role_labels         text[]  := '{}';
  v_display_name        text;
  v_is_self_only        boolean := false;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  v_is_admin :=
    public.has_permission(v_actor, 'identity.user.read')
    and exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = v_actor
        and ur.revoked_at is null
        and r.code in ('super_admin','principal','deputy')
    );

  select coalesce(array_agg(r.name order by r.name), '{}')
  into v_role_labels
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id
  where ur.user_id = v_actor and ur.revoked_at is null;

  select full_name into v_display_name
  from public.identity_profiles where id = v_actor;

  if to_regclass('public.staff_records') is not null then
    select id into v_staff_record_id
    from public.staff_records
    where profile_id = v_actor and is_active = true;
  end if;

  if to_regclass('public.academic_streams') is not null then
    select coalesce(array_agg(s.id order by s.id), '{}')
    into v_class_stream_ids
    from public.academic_streams s
    where s.class_teacher_id = v_actor and s.is_active = true;
  end if;

  if to_regclass('public.student_guardians') is not null then
    v_student_ids := v_student_ids || coalesce((
      select array_agg(distinct sg.student_id)
      from public.student_guardians sg
      join public.guardians g on g.id = sg.guardian_id
      where g.profile_id = v_actor and g.deleted_at is null
    ), '{}'::uuid[]);
  end if;

  if to_regclass('public.students') is not null then
    v_student_ids := v_student_ids || coalesce((
      select array_agg(s.id)
      from public.students s
      where s.profile_id = v_actor
    ), '{}'::uuid[]);
  end if;

  if to_regclass('public.teaching_allocations') is not null
     and exists (
       select 1 from information_schema.columns
       where table_schema = 'public'
         and table_name = 'teaching_allocations'
         and column_name = 'teacher_profile_id'
     ) then
    execute $q$
      select coalesce(array_agg(distinct subject_id), '{}'::uuid[])
      from public.teaching_allocations
      where teacher_profile_id = $1 and is_active = true
    $q$ into v_subject_ids using v_actor;

    execute $q$
      select coalesce(array_agg(distinct stream_id), '{}'::uuid[])
      from public.teaching_allocations
      where teacher_profile_id = $1 and is_active = true
    $q$ into v_subject_stream_ids using v_actor;
  end if;

  -- Union of class teacher and subject teacher streams (bug fix: previously
  -- the second select overwrote the first)
  select coalesce(array_agg(distinct id), '{}')
  into v_stream_ids
  from unnest(v_class_stream_ids || v_subject_stream_ids) id;

  v_is_self_only :=
    cardinality(v_student_ids) > 0
    and not v_is_admin
    and cardinality(v_stream_ids) = 0;

  return jsonb_build_object(
    'is_admin', v_is_admin,
    'is_self_only', v_is_self_only,
    'stream_ids', to_jsonb(v_stream_ids),
    'student_ids', to_jsonb(v_student_ids),
    'subject_ids', to_jsonb(v_subject_ids),
    'staff_record_id', v_staff_record_id,
    'role_labels', to_jsonb(v_role_labels),
    'display_name', v_display_name
  );
end;
$$;

revoke all on function public.identity_get_my_scope() from public;
grant execute on function public.identity_get_my_scope() to authenticated;

-- =============================================================================
-- 2. Helper: caller can view stream timetable?
-- =============================================================================

create or replace function public.teaching_can_view_stream_timetable(p_stream_id uuid)
returns boolean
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
  v_student_ids uuid[];
begin
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  if v_is_admin then
    return true;
  end if;

  select coalesce(array_agg(x::uuid), '{}')
  into v_stream_ids
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  if p_stream_id = any(v_stream_ids) then
    return true;
  end if;

  select coalesce(array_agg(x::uuid), '{}')
  into v_student_ids
  from jsonb_array_elements_text(coalesce(v_scope->'student_ids', '[]'::jsonb)) x;

  if exists (
    select 1 from public.students s
    where s.id = any(v_student_ids)
      and s.current_stream_id = p_stream_id
  ) then
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.teaching_can_view_stream_timetable(uuid) from public;
grant execute on function public.teaching_can_view_stream_timetable(uuid) to authenticated;

-- =============================================================================
-- 3. teaching_get_stream_timetable — published view with substitute overlay
-- =============================================================================

create or replace function public.teaching_get_stream_timetable(
  p_stream_id  uuid,
  p_as_of_date date default current_date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor      uuid := auth.uid();
  v_stream     record;
  v_version    record;
  v_template   record;
  v_slots      jsonb := '[]'::jsonb;
  v_slot       record;
  v_sub        record;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  if not public.teaching_can_view_stream_timetable(p_stream_id) then
    raise exception 'Not authorized to view this stream timetable' using errcode = '42501';
  end if;

  select s.id, s.name, s.grade_id, s.year_id,
         g.name as grade_name, g.sequence as grade_sequence,
         y.name as year_name
  into v_stream
  from public.academic_streams s
  join public.academic_grades g on g.id = s.grade_id
  join public.academic_years  y on y.id = s.year_id
  where s.id = p_stream_id;

  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  select id, version_number, published_at, notes
  into v_version
  from public.timetable_versions
  where stream_id = p_stream_id
  order by version_number desc
  limit 1;

  if v_version.id is null then
    return jsonb_build_object(
      'stream', jsonb_build_object(
        'id', v_stream.id, 'name', v_stream.name,
        'grade_id', v_stream.grade_id, 'grade_name', v_stream.grade_name,
        'grade_sequence', v_stream.grade_sequence,
        'year_id', v_stream.year_id, 'year_name', v_stream.year_name
      ),
      'version', null,
      'as_of_date', p_as_of_date,
      'template', null,
      'slots', '[]'::jsonb
    );
  end if;

  select t.id, t.name,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'day_of_week', p.day_of_week,
             'index', p.index,
             'name', p.name,
             'start_time', p.start_time,
             'end_time', p.end_time,
             'is_break', p.is_break
           ) order by p.day_of_week, p.index)
           from public.timetable_periods p where p.template_id = t.id
         ), '[]'::jsonb) as periods
  into v_template
  from public.timetable_templates t
  where t.id = public.teaching_effective_template_for_stream(p_stream_id);

  for v_slot in
    select ts.id, ts.day_of_week, ts.period_index,
           ts.snapshot_subject_id, subj.name as subject_name,
           subj.code as subject_code, subj.color as subject_color,
           ts.snapshot_teacher_profile_id, sr.full_name as teacher_name,
           ts.snapshot_room_name, ts.allocation_id
    from public.timetable_slots ts
    left join public.subjects subj on subj.id = ts.snapshot_subject_id
    left join public.staff_records sr on sr.profile_id = ts.snapshot_teacher_profile_id
    where ts.stream_id = p_stream_id and ts.version_id = v_version.id
    order by ts.day_of_week, ts.period_index
  loop
    select s.substitute_profile_id, sub_sr.full_name as substitute_name
    into v_sub
    from public.teaching_substitutes s
    join public.staff_records sub_sr on sub_sr.profile_id = s.substitute_profile_id
    where s.allocation_id = v_slot.allocation_id
      and s.from_date <= p_as_of_date
      and s.to_date >= p_as_of_date
      and not v_slot.period_index = any(s.skip_periods)
    limit 1;

    v_slots := v_slots || jsonb_build_array(jsonb_build_object(
      'slot_id', v_slot.id,
      'day_of_week', v_slot.day_of_week,
      'period_index', v_slot.period_index,
      'subject_id', v_slot.snapshot_subject_id,
      'subject_name', v_slot.subject_name,
      'subject_code', v_slot.subject_code,
      'subject_color', v_slot.subject_color,
      'teacher_profile_id', v_slot.snapshot_teacher_profile_id,
      'teacher_name', v_slot.teacher_name,
      'room_name', v_slot.snapshot_room_name,
      'substitute', case when v_sub.substitute_profile_id is null then null
        else jsonb_build_object(
          'profile_id', v_sub.substitute_profile_id,
          'name', v_sub.substitute_name
        ) end
    ));
  end loop;

  return jsonb_build_object(
    'stream', jsonb_build_object(
      'id', v_stream.id, 'name', v_stream.name,
      'grade_id', v_stream.grade_id, 'grade_name', v_stream.grade_name,
      'grade_sequence', v_stream.grade_sequence,
      'year_id', v_stream.year_id, 'year_name', v_stream.year_name
    ),
    'version', jsonb_build_object(
      'id', v_version.id,
      'version_number', v_version.version_number,
      'published_at', v_version.published_at,
      'notes', v_version.notes
    ),
    'as_of_date', p_as_of_date,
    'template', case when v_template.id is null then null else jsonb_build_object(
      'id', v_template.id, 'name', v_template.name, 'periods', v_template.periods
    ) end,
    'slots', v_slots
  );
end;
$$;

revoke all on function public.teaching_get_stream_timetable(uuid, date) from public;
grant execute on function public.teaching_get_stream_timetable(uuid, date) to authenticated;

-- =============================================================================
-- 4. teaching_get_teacher_timetable — a teacher's week with substitutions
-- =============================================================================

create or replace function public.teaching_get_teacher_timetable(
  p_teacher_profile_id uuid,
  p_week_start         date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor        uuid := auth.uid();
  v_week_start   date;
  v_week_end     date;
  v_teacher      record;
  v_primary      jsonb := '[]'::jsonb;
  v_subs         jsonb := '[]'::jsonb;
  v_periods      jsonb := '[]'::jsonb;
  v_slot         record;
  v_sub          record;
  v_dow_date     date;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  if p_teacher_profile_id <> v_actor
     and not public.has_permission(v_actor, 'teaching.workload.read_all') then
    raise exception 'Not authorized to view this teacher' using errcode = '42501';
  end if;

  select full_name, position, employee_number
  into v_teacher
  from public.staff_records
  where profile_id = p_teacher_profile_id;

  if v_teacher.full_name is null then
    raise exception 'Teacher not found' using errcode = '02000';
  end if;

  v_week_start := coalesce(
    p_week_start,
    current_date - (extract(isodow from current_date) - 1)::int
  );
  v_week_end := v_week_start + 5;

  -- Primary slots
  for v_slot in
    select ts.day_of_week, ts.period_index,
           ts.snapshot_subject_id, subj.name as subject_name,
           subj.code as subject_code, subj.color as subject_color,
           ts.snapshot_room_name,
           str.id as stream_id, str.name as stream_name, gr.name as grade_name,
           p.name as period_name, p.start_time, p.end_time,
           ta.id as allocation_id
    from public.timetable_slots ts
    join public.teaching_allocations ta on ta.id = ts.allocation_id
    join public.academic_streams str on str.id = ts.stream_id
    join public.academic_grades gr on gr.id = str.grade_id
    join public.subjects subj on subj.id = ts.snapshot_subject_id
    join public.timetable_stream_settings tss on tss.stream_id = str.id
    join public.timetable_periods p on p.template_id = tss.template_id
      and p.day_of_week = ts.day_of_week
      and p.index = ts.period_index
    where ts.snapshot_teacher_profile_id = p_teacher_profile_id
      and ts.version_id in (
        select distinct on (stream_id) id
        from public.timetable_versions
        where stream_id = ts.stream_id
        order by stream_id, version_number desc
      )
  loop
    select s.substitute_profile_id, sub_sr.full_name as substitute_name
    into v_sub
    from public.teaching_substitutes s
    join public.staff_records sub_sr on sub_sr.profile_id = s.substitute_profile_id
    where s.allocation_id = v_slot.allocation_id
      and s.from_date <= v_week_end
      and s.to_date >= v_week_start
    limit 1;

    v_primary := v_primary || jsonb_build_array(jsonb_build_object(
      'day_of_week', v_slot.day_of_week,
      'period_index', v_slot.period_index,
      'period_name', v_slot.period_name,
      'start_time', v_slot.start_time,
      'end_time', v_slot.end_time,
      'subject_name', v_slot.subject_name,
      'subject_code', v_slot.subject_code,
      'subject_color', v_slot.subject_color,
      'stream_id', v_slot.stream_id,
      'stream_name', v_slot.stream_name,
      'grade_name', v_slot.grade_name,
      'room_name', v_slot.snapshot_room_name,
      'is_substituting', false,
      'is_substituted', v_sub.substitute_profile_id is not null,
      'substitute_name', v_sub.substitute_name,
      'original_teacher_name', null
    ));
  end loop;

  -- Substitute coverage this week
  for v_sub in
    select ts.day_of_week, ts.period_index,
           ts.snapshot_subject_id, subj.name as subject_name,
           subj.code as subject_code, subj.color as subject_color,
           ts.snapshot_room_name,
           str.id as stream_id, str.name as stream_name, gr.name as grade_name,
           p.name as period_name, p.start_time, p.end_time,
           s.from_date as sub_from, s.to_date as sub_to, s.skip_periods,
           primary_sr.full_name as original_teacher_name
    from public.teaching_substitutes s
    join public.teaching_allocations ta on ta.id = s.allocation_id
    join public.timetable_slots ts on ts.allocation_id = ta.id
      and ts.version_id = (
        select id from public.timetable_versions
        where stream_id = ta.stream_id
        order by version_number desc
        limit 1
      )
    join public.academic_streams str on str.id = ta.stream_id
    join public.academic_grades gr on gr.id = str.grade_id
    join public.subjects subj on subj.id = ta.subject_id
    join public.staff_records primary_sr on primary_sr.profile_id = ta.teacher_profile_id
    join public.timetable_stream_settings tss on tss.stream_id = str.id
    join public.timetable_periods p on p.template_id = tss.template_id
      and p.day_of_week = ts.day_of_week
      and p.index = ts.period_index
    where s.substitute_profile_id = p_teacher_profile_id
      and s.from_date <= v_week_end
      and s.to_date >= v_week_start
      and not ts.period_index = any(s.skip_periods)
  loop
    v_dow_date := v_week_start + (v_sub.day_of_week - 1);
    if v_dow_date between v_sub.sub_from and v_sub.sub_to then
      v_subs := v_subs || jsonb_build_array(jsonb_build_object(
        'day_of_week', v_sub.day_of_week,
        'period_index', v_sub.period_index,
        'period_name', v_sub.period_name,
        'start_time', v_sub.start_time,
        'end_time', v_sub.end_time,
        'subject_name', v_sub.subject_name,
        'subject_code', v_sub.subject_code,
        'subject_color', v_sub.subject_color,
        'stream_id', v_sub.stream_id,
        'stream_name', v_sub.stream_name,
        'grade_name', v_sub.grade_name,
        'room_name', v_sub.snapshot_room_name,
        'is_substituting', true,
        'is_substituted', false,
        'substitute_name', null,
        'original_teacher_name', v_sub.original_teacher_name
      ));
    end if;
  end loop;

  -- Union of periods across all slots (dedupe by day+index)
  select coalesce(jsonb_agg(jsonb_build_object(
    'day_of_week', day_idx.day,
    'index', day_idx.idx,
    'name', day_idx.pname,
    'start_time', day_idx.start_time,
    'end_time', day_idx.end_time,
    'is_break', false
  ) order by day_idx.day, day_idx.idx), '[]'::jsonb)
  into v_periods
  from (
    select distinct on (day_of_week, period_index)
      day_of_week as day, period_index as idx,
      period_name as pname, start_time, end_time
    from (
      select * from jsonb_to_recordset(v_primary) as x(
        day_of_week smallint, period_index smallint, period_name text,
        start_time time, end_time time
      )
      union all
      select * from jsonb_to_recordset(v_subs) as x(
        day_of_week smallint, period_index smallint, period_name text,
        start_time time, end_time time
      )
    ) all_slots
    order by day_of_week, period_index
  ) day_idx;

  return jsonb_build_object(
    'teacher', jsonb_build_object(
      'profile_id', p_teacher_profile_id,
      'full_name', v_teacher.full_name,
      'position', v_teacher.position,
      'employee_number', v_teacher.employee_number
    ),
    'week_start', v_week_start,
    'week_end', v_week_end,
    'periods', v_periods,
    'slots', v_primary || v_subs
  );
end;
$$;

revoke all on function public.teaching_get_teacher_timetable(uuid, date) from public;
grant execute on function public.teaching_get_teacher_timetable(uuid, date) to authenticated;

-- =============================================================================
-- 5. teaching_get_my_timetable — shortcut for self
-- =============================================================================

create or replace function public.teaching_get_my_timetable(p_week_start date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  return public.teaching_get_teacher_timetable(v_actor, p_week_start);
end;
$$;

revoke all on function public.teaching_get_my_timetable(date) from public;
grant execute on function public.teaching_get_my_timetable(date) to authenticated;

-- =============================================================================
-- 6. teaching_get_stream_timetable_history — published versions list
-- =============================================================================

create or replace function public.teaching_get_stream_timetable_history(p_stream_id uuid)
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
  if not public.teaching_can_view_stream_timetable(p_stream_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', tv.id,
      'version_number', tv.version_number,
      'published_at', tv.published_at,
      'published_by', tv.published_by,
      'published_by_name', ip.full_name,
      'notes', tv.notes,
      'slot_count', (
        select count(*)::int from public.timetable_slots
        where version_id = tv.id
      )
    ) order by tv.version_number desc)
    from public.timetable_versions tv
    left join public.identity_profiles ip on ip.id = tv.published_by
    where tv.stream_id = p_stream_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_get_stream_timetable_history(uuid) from public;
grant execute on function public.teaching_get_stream_timetable_history(uuid) to authenticated;

-- =============================================================================
-- 7. teaching_get_version_slots — one version's frozen slots
-- =============================================================================

create or replace function public.teaching_get_version_slots(p_version_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_stream_id uuid;
begin
  if not public.has_permission(v_actor, 'teaching.timetable.read') then
    raise exception 'Missing teaching.timetable.read' using errcode = '42501';
  end if;

  select stream_id into v_stream_id
  from public.timetable_versions where id = p_version_id;

  if v_stream_id is null then
    raise exception 'Version not found' using errcode = '02000';
  end if;
  if not public.teaching_can_view_stream_timetable(v_stream_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'slot_id', ts.id,
      'day_of_week', ts.day_of_week,
      'period_index', ts.period_index,
      'subject_id', ts.snapshot_subject_id,
      'subject_name', subj.name,
      'subject_code', subj.code,
      'subject_color', subj.color,
      'teacher_profile_id', ts.snapshot_teacher_profile_id,
      'teacher_name', sr.full_name,
      'room_name', ts.snapshot_room_name,
      'substitute', null
    ) order by ts.day_of_week, ts.period_index)
    from public.timetable_slots ts
    left join public.subjects subj on subj.id = ts.snapshot_subject_id
    left join public.staff_records sr on sr.profile_id = ts.snapshot_teacher_profile_id
    where ts.version_id = p_version_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_get_version_slots(uuid) from public;
grant execute on function public.teaching_get_version_slots(uuid) to authenticated;