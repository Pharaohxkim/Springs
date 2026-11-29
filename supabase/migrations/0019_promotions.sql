-- 0019_promotions.sql — Domain 2 Part 2.5: Promotion planning + slot support
-- Replaces Domain 1's academic_plan_promotion + academic_execute_promotion
-- stubs (D-01/D-39's UI half). Adds candidate + plan read RPCs, plus the
-- stream-roster RPC consumed by the StudentRosterSection slot contribution.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.academic_promotion_log') is null then
    raise exception 'Domain 1 missing: academic_promotion_log';
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'academic_promotion_log_student_fk'
  ) then
    raise exception 'Part 2.1 missing: academic_promotion_log_student_fk';
  end if;
end $$;

-- =============================================================================
-- 1. Candidate read
-- =============================================================================

create or replace function public.academic_get_promotion_candidates(p_from_year_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.promotion.plan') then
    raise exception 'Missing academic.promotion.plan' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'student_id', s.id,
      'full_name', s.full_name,
      'admission_number', s.admission_number,
      'photo_url', s.photo_url,
      'status', s.status,
      'medical_alert', s.medical_alert,
      'current_stream_id', h.stream_id,
      'current_stream_name', str.name,
      'current_grade_id', str.grade_id,
      'current_grade_name', g.name,
      'current_grade_sequence', g.sequence
    ) order by g.sequence, str.name, s.full_name)
    from public.students s
    join public.student_stream_history h on h.student_id = s.id
    join public.academic_streams str on str.id = h.stream_id
    join public.academic_grades g on g.id = str.grade_id
    where h.ended_on is null
      and str.year_id = p_from_year_id
      and s.status in ('active','suspended')
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_get_promotion_candidates(uuid) from public;
grant execute on function public.academic_get_promotion_candidates(uuid) to authenticated;

-- =============================================================================
-- 2. Plan save (replaces Domain 1 stub)
-- =============================================================================

create or replace function public.academic_plan_promotion(
  p_from_year_id uuid,
  p_to_year_id   uuid,
  p_rows         jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_from    record;
  v_to      record;
  v_row     record;
  v_count   int := 0;
  v_stream  record;
begin
  if not public.has_permission(v_actor, 'academic.promotion.plan') then
    raise exception 'Missing academic.promotion.plan' using errcode = '42501';
  end if;
  if p_from_year_id = p_to_year_id then
    raise exception 'from and to year must differ' using errcode = '22023';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows must be a JSON array' using errcode = '22023';
  end if;

  select * into v_from from public.academic_years where id = p_from_year_id;
  if v_from.id is null then raise exception 'from year not found' using errcode = '02000'; end if;
  if v_from.locked_at is not null then
    raise exception 'from year is locked' using errcode = '42501';
  end if;

  select * into v_to from public.academic_years where id = p_to_year_id;
  if v_to.id is null then raise exception 'to year not found' using errcode = '02000'; end if;
  if v_to.locked_at is not null then
    raise exception 'to year is locked' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.academic_promotion_log
    where from_year_id = p_from_year_id and to_year_id = p_to_year_id
      and status = 'executed'
  ) then
    raise exception 'Plan already executed for this year pair; cannot replan'
      using errcode = '42501';
  end if;

  -- No duplicate student_id
  if exists (
    select student_id from jsonb_to_recordset(p_rows) as x(student_id uuid)
    group by student_id having count(*) > 1
  ) then
    raise exception 'Duplicate student_ids in plan' using errcode = '22023';
  end if;

  -- Clear existing planned rows for this pair, then insert
  delete from public.academic_promotion_log
  where from_year_id = p_from_year_id and to_year_id = p_to_year_id
    and status = 'planned';

  for v_row in
    select * from jsonb_to_recordset(p_rows) as x(
      student_id uuid,
      from_stream_id uuid,
      to_stream_id uuid,
      notes text
    )
  loop
    -- Validate target stream belongs to the target year (if provided)
    if v_row.to_stream_id is not null then
      select s.id, s.year_id into v_stream
      from public.academic_streams s
      where s.id = v_row.to_stream_id and s.is_active = true;

      if v_stream.id is null then
        raise exception 'Target stream not found or inactive: %', v_row.to_stream_id
          using errcode = '22023';
      end if;
      if v_stream.year_id <> p_to_year_id then
        raise exception 'Target stream is not in the target year' using errcode = '22023';
      end if;
    end if;

    -- from_stream_id must belong to the from year (if provided)
    if v_row.from_stream_id is not null then
      if not exists (
        select 1 from public.academic_streams
        where id = v_row.from_stream_id and year_id = p_from_year_id
      ) then
        raise exception 'from_stream_id not in from year' using errcode = '22023';
      end if;
    end if;

    insert into public.academic_promotion_log (
      from_year_id, to_year_id, from_stream_id, to_stream_id,
      student_id, status, notes, planned_at
    ) values (
      p_from_year_id, p_to_year_id, v_row.from_stream_id, v_row.to_stream_id,
      v_row.student_id, 'planned', v_row.notes, now()
    );

    v_count := v_count + 1;
  end loop;

  perform public.fn_permission_audit(
    'academic.promotion.planned', v_actor, null,
    format('promotion:%s→%s', p_from_year_id, p_to_year_id),
    jsonb_build_object('row_count', v_count)
  );

  return jsonb_build_object('planned', v_count);
end;
$$;

revoke all on function public.academic_plan_promotion(uuid, uuid, jsonb) from public;
grant execute on function public.academic_plan_promotion(uuid, uuid, jsonb) to authenticated;

-- =============================================================================
-- 3. Plan read
-- =============================================================================

create or replace function public.academic_get_promotion_plan(
  p_from_year_id uuid,
  p_to_year_id   uuid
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
  if not public.has_permission(v_actor, 'academic.promotion.plan') then
    raise exception 'Missing academic.promotion.plan' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', pl.id,
      'student_id', pl.student_id,
      'student_name', s.full_name,
      'admission_number', s.admission_number,
      'photo_url', s.photo_url,
      'student_status', s.status,
      'from_stream_id', pl.from_stream_id,
      'from_stream_name', fstr.name,
      'from_grade_name', fgr.name,
      'to_stream_id', pl.to_stream_id,
      'to_stream_name', tstr.name,
      'to_grade_name', tgr.name,
      'action', case
        when pl.to_stream_id is null then 'graduate'
        when tgr.sequence > fgr.sequence then 'promote'
        when tgr.sequence = fgr.sequence then 'repeat'
        else 'demote'
      end,
      'status', pl.status,
      'notes', pl.notes,
      'planned_at', pl.planned_at,
      'executed_at', pl.executed_at
    ) order by fgr.sequence, fstr.name, s.full_name)
    from public.academic_promotion_log pl
    join public.students s on s.id = pl.student_id
    left join public.academic_streams fstr on fstr.id = pl.from_stream_id
    left join public.academic_grades  fgr  on fgr.id  = fstr.grade_id
    left join public.academic_streams tstr on tstr.id = pl.to_stream_id
    left join public.academic_grades  tgr  on tgr.id  = tstr.grade_id
    where pl.from_year_id = p_from_year_id and pl.to_year_id = p_to_year_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_get_promotion_plan(uuid, uuid) from public;
grant execute on function public.academic_get_promotion_plan(uuid, uuid) to authenticated;

-- =============================================================================
-- 4. Plan clear
-- =============================================================================

create or replace function public.academic_clear_promotion_plan(
  p_from_year_id uuid,
  p_to_year_id   uuid
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_count int;
begin
  if not public.has_permission(v_actor, 'academic.promotion.plan') then
    raise exception 'Missing academic.promotion.plan' using errcode = '42501';
  end if;

  delete from public.academic_promotion_log
  where from_year_id = p_from_year_id and to_year_id = p_to_year_id
    and status = 'planned';

  get diagnostics v_count = row_count;

  perform public.fn_permission_audit(
    'academic.promotion.plan_cleared', v_actor, null,
    format('promotion:%s→%s', p_from_year_id, p_to_year_id),
    jsonb_build_object('cleared', v_count)
  );

  return v_count;
end;
$$;

revoke all on function public.academic_clear_promotion_plan(uuid, uuid) from public;
grant execute on function public.academic_clear_promotion_plan(uuid, uuid) to authenticated;

-- =============================================================================
-- 5. Execute (replaces Domain 1 stub)
-- =============================================================================

create or replace function public.academic_execute_promotion(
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
  v_to_year   record;
  v_plan_row  record;
  v_current   uuid;
  v_executed  int := 0;
  v_failed    jsonb := '[]'::jsonb;
begin
  if not public.has_permission(v_actor, 'academic.promotion.execute') then
    raise exception 'Missing academic.promotion.execute' using errcode = '42501';
  end if;

  select * into v_to_year from public.academic_years where id = p_to_year_id;
  if v_to_year.id is null then raise exception 'to year not found' using errcode = '02000'; end if;
  if v_to_year.locked_at is not null then
    raise exception 'to year is locked' using errcode = '42501';
  end if;
  if v_to_year.start_date > current_date then
    raise exception 'Target year (%) has not started (starts %)',
      v_to_year.name, v_to_year.start_date using errcode = '22023';
  end if;

  for v_plan_row in
    select * from public.academic_promotion_log
    where from_year_id = p_from_year_id
      and to_year_id = p_to_year_id
      and status = 'planned'
    order by student_id
  loop
    begin
      -- Drift check: student's current stream must match the plan
      if v_plan_row.from_stream_id is not null then
        select current_stream_id into v_current
        from public.students where id = v_plan_row.student_id;

        if v_current is distinct from v_plan_row.from_stream_id then
          raise exception 'Student stream changed since planning (expected %, got %)',
            v_plan_row.from_stream_id, v_current using errcode = '22023';
        end if;
      end if;

      if v_plan_row.to_stream_id is null then
        -- Graduate
        update public.student_stream_history
        set ended_on = current_date - 1
        where student_id = v_plan_row.student_id and ended_on is null;

        update public.students
        set status = 'graduated',
            exited_on = current_date,
            exit_reason = coalesce(v_plan_row.notes, 'Completed highest grade'),
            current_stream_id = null
        where id = v_plan_row.student_id;
      else
        -- Promote / repeat
        update public.student_stream_history
        set ended_on = v_to_year.start_date - 1
        where student_id = v_plan_row.student_id and ended_on is null;

        insert into public.student_stream_history
          (student_id, stream_id, started_on, changed_by, reason)
        values
          (v_plan_row.student_id, v_plan_row.to_stream_id,
           v_to_year.start_date, v_actor,
           coalesce(v_plan_row.notes, 'Promoted from previous year'));

        update public.students
        set current_stream_id = v_plan_row.to_stream_id
        where id = v_plan_row.student_id;
      end if;

      update public.academic_promotion_log
      set status = 'executed', executed_at = now(), executed_by = v_actor
      where id = v_plan_row.id;

      perform public.fn_permission_audit(
        'academic.promotion.executed', v_actor, v_plan_row.student_id,
        'promotion:' || v_plan_row.id::text,
        jsonb_build_object(
          'from_stream_id', v_plan_row.from_stream_id,
          'to_stream_id', v_plan_row.to_stream_id,
          'graduated', v_plan_row.to_stream_id is null
        )
      );

      v_executed := v_executed + 1;
    exception when others then
      v_failed := v_failed || jsonb_build_array(
        jsonb_build_object(
          'student_id', v_plan_row.student_id,
          'error', sqlerrm
        )
      );
    end;
  end loop;

  -- Single pg_notify per batch — one WAL write regardless of row count
  if v_executed > 0 then
    perform pg_notify(
      'people_student_events',
      jsonb_build_object(
        'kind', 'promotions.executed',
        'from_year_id', p_from_year_id,
        'to_year_id', p_to_year_id,
        'count', v_executed
      )::text
    );
  end if;

  perform public.fn_permission_audit(
    'academic.promotion.batch_completed', v_actor, null,
    format('promotion:%s→%s', p_from_year_id, p_to_year_id),
    jsonb_build_object('executed', v_executed, 'failed', jsonb_array_length(v_failed))
  );

  return jsonb_build_object('executed', v_executed, 'failed', v_failed);
end;
$$;

revoke all on function public.academic_execute_promotion(uuid, uuid) from public;
grant execute on function public.academic_execute_promotion(uuid, uuid) to authenticated;

-- =============================================================================
-- 6. Stream roster (slot support)
-- =============================================================================

create or replace function public.people_list_stream_roster(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'student_id', s.id,
      'full_name', s.full_name,
      'admission_number', s.admission_number,
      'photo_url', s.photo_url,
      'status', s.status,
      'medical_alert', s.medical_alert
    ) order by s.full_name)
    from public.students s
    join public.student_stream_history h on h.student_id = s.id
    where h.stream_id = p_stream_id and h.ended_on is null
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_stream_roster(uuid) from public;
grant execute on function public.people_list_stream_roster(uuid) to authenticated;