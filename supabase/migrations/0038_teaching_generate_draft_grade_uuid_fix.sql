-- Fix draft generation assigning the stream's UUID grade_id to an integer.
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

  select y.locked_at
  into v_locked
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
