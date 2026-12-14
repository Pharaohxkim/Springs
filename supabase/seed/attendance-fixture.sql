-- attendance-fixture.sql — Domain 5 fixture
-- Creates 5 days of registers for Grade 1 · A across recent school days,
-- with a mix of statuses to exercise every UI state.

do $$
declare
  v_admin        uuid;
  v_teacher      uuid;
  v_stream_g1a   uuid;
  v_students     uuid[];
  v_date         date;
  v_register_id  uuid;
  v_idx          int;
  v_statuses     text[] := array['present','present','present','absent','late'];
  v_status       text;
  v_sid          uuid;
  v_att_marked   int;
  v_school_days  int := 0;
begin
  select id into v_admin from auth.users where email = 'admin@springs.test';
  select id into v_teacher from auth.users where email = 'teacher1@springs.test';
  if v_admin is null or v_teacher is null then
    raise exception 'Run admin + academic + people fixtures first';
  end if;

  select id into v_stream_g1a from public.academic_streams
  where name = 'Grade 1 · A' and is_active = true limit 1;
  if v_stream_g1a is null then
    raise exception 'Grade 1 · A stream missing';
  end if;

  select array_agg(id order by full_name)
  into v_students
  from public.students
  where current_stream_id = v_stream_g1a and status in ('active','suspended');

  if coalesce(array_length(v_students, 1), 0) = 0 then
    raise exception 'No students in Grade 1 · A — run people fixture first';
  end if;

  -- Walk back from today, open registers on school days
  v_date := current_date;
  while v_school_days < 5 loop
    if public.academic_is_school_day(v_date) then
      v_school_days := v_school_days + 1;

      -- Skip if a register already exists
      select id into v_register_id from public.attendance_registers
      where stream_id = v_stream_g1a and register_date = v_date;

      if v_register_id is null then
        begin
          perform public.attendance_open_register(v_stream_g1a, v_date);
          select id into v_register_id from public.attendance_registers
          where stream_id = v_stream_g1a and register_date = v_date;
        exception when others then
          raise notice 'Skipping % — %', v_date, sqlerrm;
          v_register_id := null;
        end;
      end if;

      if v_register_id is not null then
        -- Mark each student
        v_idx := 0;
        foreach v_sid in array v_students loop
          v_status := v_statuses[1 + (v_idx % array_length(v_statuses, 1))];
          v_idx := v_idx + 1;

          insert into public.attendance_marks
            (register_id, student_id, status, marked_by)
          values
            (v_register_id, v_sid, v_status, v_teacher)
          on conflict (register_id, student_id) do nothing;
        end loop;

        update public.attendance_registers
        set marked_count = array_length(v_students, 1),
            last_marked_at = now()
        where id = v_register_id;
      end if;
    end if;
    v_date := v_date - 1;
  end loop;

  raise notice '✓ attendance-fixture: % registers with marks',
    (select count(*) from public.attendance_registers where stream_id = v_stream_g1a);
end $$;