-- 0030_assessment_mark_entry.sql — Domain 4 Part 4.3A: Mark entry backend
-- Owner: Domain 4 freeze contract
-- Depends on: 0001–0029.
--
-- Adds:
--   • Unique index on exam_audit_batches (session-based batching)
--   • 6 RPCs:
--       assessment_compute_grade
--       assessment_update_exam_subject_config
--       assessment_list_entries
--       assessment_get_entry_data
--       assessment_save_marks_batch
--       assessment_submit_subject
--
-- Design notes:
--   • Marker is the class-level entry owner (per Q-C). They enter marks for
--     ALL subjects in their class. Admins (super_admin/principal, based on
--     is_admin in scope) can override. Deputy lacks enter_marks permission.
--   • Grades and points computed at save time from the current default
--     scale, stored on the marks row. Changing the scale post-hoc does NOT
--     retroactively recompute historical marks.
--   • Absence stored as raw_marks = NULL, is_active = false.
--   • Editing allowed when:
--       - exam = entry_open AND status IN (pending, in_progress, returned)
--       - status = returned AND exam NOT in (published, cancelled)
--   • Submission requires every roster student to have a mark OR be absent.
--   • Audit batches keyed by session_id (client-generated) — one row per
--     session, appended per save call. Marked submitted=true on submit.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.marks') is null then
    raise exception 'Part 4.1 missing: marks';
  end if;
  if to_regclass('public.exam_audit_batches') is null then
    raise exception 'Part 4.1 missing: exam_audit_batches';
  end if;
end $$;

-- =============================================================================
-- 1. Unique index for audit session batching
-- =============================================================================

create unique index if not exists eab_session_uniq
  on public.exam_audit_batches (exam_id, stream_id, subject_id, marker_profile_id, session_id)
  where session_id is not null;

-- =============================================================================
-- 2. Grade computation helper
-- =============================================================================

create or replace function public.assessment_compute_grade(
  p_scale_id   uuid,
  p_percentage numeric
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_band record;
begin
  if p_scale_id is null or p_percentage is null then
    return null;
  end if;

  select b.label, b.points
  into v_band
  from public.grade_scale_bands b
  where b.scale_id = p_scale_id
    and round(p_percentage, 2) >= b.min_percentage
    and round(p_percentage, 2) <= b.max_percentage
  order by b.sort_order
  limit 1;

  if v_band.label is null then
    return null;
  end if;

  return jsonb_build_object(
    'grade', v_band.label,
    'points', v_band.points
  );
end;
$$;

revoke all on function public.assessment_compute_grade(uuid, numeric) from public;
grant execute on function public.assessment_compute_grade(uuid, numeric) to authenticated;

-- =============================================================================
-- 3. Subject config (sections)
-- =============================================================================

create or replace function public.assessment_update_exam_subject_config(
  p_exam_id      uuid,
  p_subject_id   uuid,
  p_max_marks    numeric,
  p_has_sections boolean,
  p_sections     jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor           uuid := auth.uid();
  v_sections        jsonb := coalesce(p_sections, '[]'::jsonb);
  v_total_max       numeric;
  v_section         record;
  v_section_sum     numeric := 0;
  v_section_count   int;
begin
  if not public.has_permission(v_actor, 'assessment.exam.schedule') then
    raise exception 'Missing assessment.exam.schedule' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.exam_subjects
    where exam_id = p_exam_id and subject_id = p_subject_id
  ) then
    raise exception 'Exam subject config not found' using errcode = '02000';
  end if;

  -- Reject config change once entry has started (any cell beyond pending)
  if exists (
    select 1 from public.exam_subject_status
    where exam_id = p_exam_id and subject_id = p_subject_id
      and status <> 'pending'
  ) then
    raise exception 'Cannot change subject config: entry has started'
      using errcode = '22023';
  end if;

  if p_has_sections then
    if jsonb_typeof(v_sections) <> 'array' or jsonb_array_length(v_sections) < 1 then
      raise exception 'At least 1 section required' using errcode = '22023';
    end if;
    v_section_count := jsonb_array_length(v_sections);

    for v_section in
      select * from jsonb_to_recordset(v_sections) as x(
        label text, max_marks numeric
      )
    loop
      if v_section.label is null or length(trim(v_section.label)) < 1 then
        raise exception 'Section label required' using errcode = '22023';
      end if;
      if v_section.max_marks is null or v_section.max_marks <= 0 then
        raise exception 'Section max_marks must be > 0' using errcode = '22023';
      end if;
      v_section_sum := v_section_sum + v_section.max_marks;
    end loop;

    v_total_max := v_section_sum;
  else
    if p_max_marks is null or p_max_marks <= 0 then
      raise exception 'max_marks must be > 0' using errcode = '22023';
    end if;
    v_total_max := p_max_marks;
  end if;

  update public.exam_subjects
  set max_marks = coalesce(p_max_marks, 100),
      has_sections = p_has_sections,
      sections = v_sections,
      total_max_marks = v_total_max
  where exam_id = p_exam_id and subject_id = p_subject_id;

  perform public.fn_permission_audit(
    'assessment.exam.subject_config_updated', v_actor, null,
    format('exam:%s/subject:%s', p_exam_id, p_subject_id),
    jsonb_build_object(
      'has_sections', p_has_sections,
      'total_max_marks', v_total_max,
      'section_count', case when p_has_sections then v_section_count else 0 end
    )
  );
end;
$$;

revoke all on function public.assessment_update_exam_subject_config(uuid, uuid, numeric, boolean, jsonb) from public;
grant execute on function public.assessment_update_exam_subject_config(uuid, uuid, numeric, boolean, jsonb) to authenticated;

-- =============================================================================
-- 4. List entries for the caller
-- =============================================================================

create or replace function public.assessment_list_entries(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor           uuid := auth.uid();
  v_scope           jsonb;
  v_is_admin        boolean;
  v_class_streams   uuid[] := '{}';
begin
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  select coalesce(array_agg(s.id), '{}')
  into v_class_streams
  from public.academic_streams s
  where s.class_teacher_id = v_actor and s.is_active = true;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'exam_id', ess.exam_id,
      'stream_id', ess.stream_id,
      'subject_id', ess.subject_id,
      'stream_name', s.name,
      'grade_name', g.name,
      'grade_sequence', g.sequence,
      'subject_name', subj.name,
      'subject_code', subj.code,
      'subject_color', subj.color,
      'status', ess.status,
      'submitted_at', ess.submitted_at,
      'reviewed_at', ess.reviewed_at,
      'return_reason', ess.return_reason,
      'marker_profile_id', es.marker_profile_id,
      'marker_name', marker_ip.full_name,
      'exam_status', e.status,
      'can_edit',
        public.has_permission(v_actor, 'assessment.exam.enter_marks')
        and (v_is_admin or es.marker_profile_id = v_actor)
        and ess.status in ('pending','in_progress','returned'),
      'can_submit',
        public.has_permission(v_actor, 'assessment.exam.submit_marks')
        and (v_is_admin or es.marker_profile_id = v_actor)
        and ess.status in ('pending','in_progress','returned')
    ) order by g.sequence, s.name, subj.name)
    from public.exam_subject_status ess
    join public.exams e on e.id = ess.exam_id
    join public.academic_streams s on s.id = ess.stream_id
    join public.academic_grades g on g.id = s.grade_id
    join public.subjects subj on subj.id = ess.subject_id
    left join public.exam_streams es on es.exam_id = ess.exam_id and es.stream_id = ess.stream_id
    left join public.identity_profiles marker_ip on marker_ip.id = es.marker_profile_id
    where ess.exam_id = p_exam_id
      and (
        v_is_admin
        or es.marker_profile_id = v_actor
        or s.id = any(v_class_streams)
      )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_entries(uuid) from public;
grant execute on function public.assessment_list_entries(uuid) to authenticated;

-- =============================================================================
-- 5. Entry data (full page payload)
-- =============================================================================

create or replace function public.assessment_get_entry_data(
  p_exam_id    uuid,
  p_stream_id  uuid,
  p_subject_id uuid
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
  v_is_marker   boolean;
  v_is_class_t  boolean;
  v_exam        record;
  v_stream      record;
  v_subject     record;
  v_exam_subj   record;
  v_status      record;
  v_scale_id    uuid;
  v_can_edit    boolean := false;
  v_can_submit  boolean := false;
  v_roster      jsonb;
  v_stats       jsonb;
begin
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;

  select s.id, s.name, s.grade_id, g.name as grade_name,
         s.class_teacher_id
  into v_stream
  from public.academic_streams s
  join public.academic_grades g on g.id = s.grade_id
  where s.id = p_stream_id;
  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  select subj.id, subj.name, subj.code, subj.color
  into v_subject
  from public.subjects subj where subj.id = p_subject_id;
  if v_subject.id is null then
    raise exception 'Subject not found' using errcode = '02000';
  end if;

  select * into v_exam_subj
  from public.exam_subjects
  where exam_id = p_exam_id and subject_id = p_subject_id;
  if v_exam_subj.id is null then
    raise exception 'Subject config missing for this exam' using errcode = '02000';
  end if;

  select * into v_status
  from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status missing' using errcode = '02000';
  end if;

  -- Scope check: marker OR admin OR class teacher of this stream
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  select exists (
    select 1 from public.exam_streams
    where exam_id = p_exam_id and stream_id = p_stream_id and marker_profile_id = v_actor
  ) into v_is_marker;

  v_is_class_t := v_stream.class_teacher_id is not distinct from v_actor;

  if not v_is_admin and not v_is_marker and not v_is_class_t then
    raise exception 'Not authorized for this entry' using errcode = '42501';
  end if;

  -- Determine edit/submit capability
  v_can_edit :=
    public.has_permission(v_actor, 'assessment.exam.enter_marks')
    and (v_is_admin or v_is_marker)
    and v_status.status in ('pending','in_progress','returned')
    and (
      v_exam.status = 'entry_open'
      or (v_status.status = 'returned' and v_exam.status not in ('published','cancelled'))
    );

  -- Grade scale
  select coalesce(
    s.default_grade_scale_id,
    (select id from public.grade_scales where is_default = true limit 1)
  )
  into v_scale_id
  from public.assessment_settings s where s.id = 1;

  -- Roster + marks
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_id', st.id,
    'admission_number', st.admission_number,
    'full_name', st.full_name,
    'photo_url', st.photo_url,
    'student_status', st.status,
    'mark_id', m.id,
    'raw_marks', m.raw_marks,
    'sections', m.sections,
    'total_marks', m.total_marks,
    'percentage', m.percentage,
    'grade', m.grade,
    'points', m.points,
    'subject_comment', m.subject_comment,
    'is_absent', case when m.id is null then false
                      when m.is_active = true then false
                      else true end,
    'has_mark', m.id is not null,
    'updated_at', m.updated_at
  ) order by st.full_name), '[]'::jsonb)
  into v_roster
  from public.students st
  left join public.marks m on m.student_id = st.id
    and m.exam_id = p_exam_id
    and m.stream_id = p_stream_id
    and m.subject_id = p_subject_id
  where st.current_stream_id = p_stream_id
    and st.status in ('active','suspended');

  -- Stats
  select jsonb_build_object(
    'total', count(*)::int,
    'entered', count(*) filter (
      where m.id is not null and m.is_active = true and m.total_marks is not null
    )::int,
    'absent', count(*) filter (
      where m.id is not null and m.is_active = false
    )::int,
    'missing', count(*) filter (
      where m.id is null or (m.is_active = true and m.total_marks is null)
    )::int,
    'mean', case
      when count(*) filter (where m.id is not null and m.is_active = true and m.total_marks is not null) > 0
      then round(avg(m.total_marks) filter (where m.id is not null and m.is_active = true and m.total_marks is not null), 2)
      else null end,
    'high', max(m.total_marks) filter (where m.id is not null and m.is_active = true),
    'low',  min(m.total_marks) filter (where m.id is not null and m.is_active = true)
  )
  into v_stats
  from public.students st
  left join public.marks m on m.student_id = st.id
    and m.exam_id = p_exam_id
    and m.stream_id = p_stream_id
    and m.subject_id = p_subject_id
  where st.current_stream_id = p_stream_id
    and st.status in ('active','suspended');

  v_can_submit :=
    public.has_permission(v_actor, 'assessment.exam.submit_marks')
    and v_can_edit
    and v_status.status in ('pending','in_progress','returned')
    and coalesce((v_stats->>'missing')::int, 0) = 0;

  return jsonb_build_object(
    'exam', jsonb_build_object(
      'id', v_exam.id,
      'name', v_exam.name,
      'status', v_exam.status,
      'entry_open_at', v_exam.entry_open_at,
      'entry_close_at', v_exam.entry_close_at
    ),
    'stream', jsonb_build_object(
      'id', v_stream.id,
      'name', v_stream.name,
      'grade_id', v_stream.grade_id,
      'grade_name', v_stream.grade_name
    ),
    'subject', jsonb_build_object(
      'id', v_subject.id,
      'name', v_subject.name,
      'code', v_subject.code,
      'color', v_subject.color,
      'max_marks', v_exam_subj.max_marks,
      'total_max_marks', v_exam_subj.total_max_marks,
      'has_sections', v_exam_subj.has_sections,
      'sections', v_exam_subj.sections
    ),
    'entry_status', v_status.status,
    'return_reason', v_status.return_reason,
    'returned_at', v_status.returned_at,
    'submitted_at', v_status.submitted_at,
    'reviewed_at', v_status.reviewed_at,
    'last_marked_at', v_status.last_marked_at,
    'can_edit', v_can_edit,
    'can_submit', v_can_submit,
    'grade_scale_id', v_scale_id,
    'roster', v_roster,
    'stats', v_stats
  );
end;
$$;

revoke all on function public.assessment_get_entry_data(uuid, uuid, uuid) from public;
grant execute on function public.assessment_get_entry_data(uuid, uuid, uuid) to authenticated;

-- =============================================================================
-- 6. Save marks batch
-- =============================================================================

create or replace function public.assessment_save_marks_batch(
  p_exam_id    uuid,
  p_stream_id  uuid,
  p_subject_id uuid,
  p_session_id uuid,
  p_marks      jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_is_marker   boolean;
  v_exam        record;
  v_status      record;
  v_exam_subj   record;
  v_scale_id    uuid;
  v_row         record;
  v_section     record;
  v_section_cfg record;
  v_saved       int := 0;
  v_rejected    jsonb := '[]'::jsonb;
  v_changes     jsonb := '[]'::jsonb;
  v_updated     jsonb := '[]'::jsonb;
  v_total       numeric;
  v_percentage  numeric;
  v_grade_obj   jsonb;
  v_total_max   numeric;
  v_section_sum numeric;
  v_mark_id     uuid;
  v_sec_count   int;
begin
  -- Guards
  if not public.has_permission(v_actor, 'assessment.exam.enter_marks') then
    raise exception 'Missing assessment.exam.enter_marks' using errcode = '42501';
  end if;
  if p_session_id is null then
    raise exception 'session_id required' using errcode = '22023';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;
  if v_exam.status in ('published','cancelled') then
    raise exception 'Exam is %', v_exam.status using errcode = '22023';
  end if;
  if v_exam.status not in ('entry_open','entry_closed','review_in_progress') then
    raise exception 'Entry not open (exam status: %)', v_exam.status using errcode = '22023';
  end if;

  select * into v_status
  from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status not found' using errcode = '02000';
  end if;
  if v_status.status not in ('pending','in_progress','returned') then
    raise exception 'Cannot edit: status is %', v_status.status using errcode = '22023';
  end if;

  -- Window check: only entry_open OR returned cell may be edited
  if v_exam.status <> 'entry_open' and v_status.status <> 'returned' then
    raise exception 'Entry window closed for this subject' using errcode = '22023';
  end if;

  -- Marker check
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  select exists (
    select 1 from public.exam_streams
    where exam_id = p_exam_id and stream_id = p_stream_id and marker_profile_id = v_actor
  ) into v_is_marker;

  if not v_is_admin and not v_is_marker then
    raise exception 'Not assigned as marker for this class' using errcode = '42501';
  end if;

  select * into v_exam_subj
  from public.exam_subjects
  where exam_id = p_exam_id and subject_id = p_subject_id;
  if v_exam_subj.id is null then
    raise exception 'Subject config not found' using errcode = '02000';
  end if;
  v_total_max := v_exam_subj.total_max_marks;

  select coalesce(
    s.default_grade_scale_id,
    (select id from public.grade_scales where is_default = true limit 1)
  )
  into v_scale_id
  from public.assessment_settings s where s.id = 1;

  if p_marks is null or jsonb_typeof(p_marks) <> 'array' then
    raise exception 'p_marks must be an array' using errcode = '22023';
  end if;

  for v_row in
    select * from jsonb_to_recordset(p_marks) as x(
      student_id      uuid,
      raw_marks       numeric,
      sections        jsonb,
      is_absent       boolean,
      subject_comment text
    )
  loop
    begin
      -- Student must be in current roster
      if not exists (
        select 1 from public.students
        where id = v_row.student_id
          and current_stream_id = p_stream_id
          and status in ('active','suspended')
      ) then
        raise exception 'Student not in roster';
      end if;

      if coalesce(v_row.is_absent, false) then
        -- Absent: NULL marks, inactive row
        insert into public.marks (
          exam_id, stream_id, subject_id, student_id,
          raw_marks, sections, total_marks, percentage, grade, points,
          subject_comment, entered_by, is_active
        ) values (
          p_exam_id, p_stream_id, p_subject_id, v_row.student_id,
          null, '[]'::jsonb, null, null, null, null,
          v_row.subject_comment, v_actor, false
        )
        on conflict (exam_id, stream_id, subject_id, student_id) do update set
          raw_marks = null,
          sections = '[]'::jsonb,
          total_marks = null,
          percentage = null,
          grade = null,
          points = null,
          subject_comment = excluded.subject_comment,
          is_active = false,
          entered_by = v_actor,
          updated_at = now()
        returning id into v_mark_id;

        v_saved := v_saved + 1;
        v_changes := v_changes || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id,
          'is_absent', true
        ));
        v_updated := v_updated || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id,
          'mark_id', v_mark_id,
          'raw_marks', null,
          'total_marks', null,
          'percentage', null,
          'grade', null,
          'points', null,
          'is_absent', true
        ));
      else
        -- Compute total
        if v_exam_subj.has_sections then
          if v_row.sections is null or jsonb_typeof(v_row.sections) <> 'array' then
            raise exception 'Sections required';
          end if;
          v_sec_count := jsonb_array_length(v_row.sections);
          if v_sec_count <> jsonb_array_length(v_exam_subj.sections) then
            raise exception 'Section count mismatch (expected %, got %)',
              jsonb_array_length(v_exam_subj.sections), v_sec_count;
          end if;

          v_total := 0;
          for i in 0..(v_sec_count - 1) loop
            v_section := null;
            v_section_cfg := null;

            select * into v_section from jsonb_to_record(v_row.sections->i) as x(
              label text, marks numeric
            );
            select * into v_section_cfg from jsonb_to_record(v_exam_subj.sections->i) as y(
              label text, max_marks numeric
            );

            if v_section.marks is null or v_section.marks < 0 or v_section.marks > v_section_cfg.max_marks then
              raise exception 'Section % (%) marks out of range (0–%)',
                i+1, coalesce(v_section.label, ''), v_section_cfg.max_marks;
            end if;

            v_total := v_total + v_section.marks;
          end loop;
        else
          if v_row.raw_marks is null
             or v_row.raw_marks < 0
             or v_row.raw_marks > v_exam_subj.max_marks then
            raise exception 'Mark out of range (0–%)', v_exam_subj.max_marks;
          end if;
          v_total := v_row.raw_marks;
        end if;

        v_percentage := round((v_total / v_total_max) * 100, 2);
        v_grade_obj := public.assessment_compute_grade(v_scale_id, v_percentage);

        if v_grade_obj is null then
          raise exception 'No grade band matches percentage %', v_percentage;
        end if;

        insert into public.marks (
          exam_id, stream_id, subject_id, student_id,
          raw_marks, sections, total_marks, percentage, grade, points,
          subject_comment, entered_by, is_active
        ) values (
          p_exam_id, p_stream_id, p_subject_id, v_row.student_id,
          case when v_exam_subj.has_sections then null else v_row.raw_marks end,
          coalesce(v_row.sections, '[]'::jsonb),
          v_total, v_percentage,
          v_grade_obj->>'grade',
          (v_grade_obj->>'points')::smallint,
          v_row.subject_comment, v_actor, true
        )
        on conflict (exam_id, stream_id, subject_id, student_id) do update set
          raw_marks = case when v_exam_subj.has_sections then null else excluded.raw_marks end,
          sections = excluded.sections,
          total_marks = excluded.total_marks,
          percentage = excluded.percentage,
          grade = excluded.grade,
          points = excluded.points,
          subject_comment = excluded.subject_comment,
          is_active = true,
          entered_by = v_actor,
          updated_at = now()
        returning id into v_mark_id;

        v_saved := v_saved + 1;
        v_changes := v_changes || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id,
          'raw_marks', v_row.raw_marks,
          'is_absent', false
        ));
        v_updated := v_updated || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id,
          'mark_id', v_mark_id,
          'raw_marks', case when v_exam_subj.has_sections then null else v_row.raw_marks end,
          'total_marks', v_total,
          'percentage', v_percentage,
          'grade', v_grade_obj->>'grade',
          'points', (v_grade_obj->>'points')::smallint,
          'is_absent', false
        ));
      end if;
    exception when others then
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object(
        'student_id', v_row.student_id,
        'error', sqlerrm
      ));
    end;
  end loop;

  -- Update status transitions
  if v_saved > 0 then
    if v_status.status = 'pending' then
      update public.exam_subject_status
      set status = 'in_progress', last_marked_at = now()
      where id = v_status.id;
    elsif v_status.status = 'returned' then
      -- Preserve return_reason; clear it only on submit
      update public.exam_subject_status
      set status = 'in_progress', last_marked_at = now()
      where id = v_status.id;
    else
      update public.exam_subject_status
      set last_marked_at = now()
      where id = v_status.id;
    end if;

    -- Audit batch upsert
    insert into public.exam_audit_batches (
      exam_id, stream_id, subject_id, marker_profile_id, session_id,
      session_started_at, session_ended_at, changed_count, changes, submitted
    ) values (
      p_exam_id, p_stream_id, p_subject_id, v_actor, p_session_id,
      now(), now(), v_saved, v_changes, false
    )
    on conflict (exam_id, stream_id, subject_id, marker_profile_id, session_id)
      where session_id is not null
    do update set
      changes = public.exam_audit_batches.changes || excluded.changes,
      changed_count = public.exam_audit_batches.changed_count + excluded.changed_count,
      session_ended_at = now();
  end if;

  return jsonb_build_object(
    'saved', v_saved,
    'rejected', v_rejected,
    'updated_marks', v_updated
  );
end;
$$;

revoke all on function public.assessment_save_marks_batch(uuid, uuid, uuid, uuid, jsonb) from public;
grant execute on function public.assessment_save_marks_batch(uuid, uuid, uuid, uuid, jsonb) to authenticated;

-- =============================================================================
-- 7. Submit subject
-- =============================================================================

create or replace function public.assessment_submit_subject(
  p_exam_id    uuid,
  p_stream_id  uuid,
  p_subject_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor         uuid := auth.uid();
  v_scope         jsonb;
  v_is_admin      boolean;
  v_is_marker     boolean;
  v_exam          record;
  v_status        record;
  v_exam_stream   record;
  v_missing       int;
  v_missing_list  jsonb;
  v_reviewer      uuid;
  v_reviewer_user uuid;
  v_stream        record;
  v_subject       record;
begin
  if not public.has_permission(v_actor, 'assessment.exam.submit_marks') then
    raise exception 'Missing assessment.exam.submit_marks' using errcode = '42501';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;
  if v_exam.status in ('published','cancelled') then
    raise exception 'Exam is %', v_exam.status using errcode = '22023';
  end if;

  select * into v_status
  from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status not found' using errcode = '02000';
  end if;
  if v_status.status not in ('pending','in_progress','returned') then
    raise exception 'Cannot submit: status is %', v_status.status using errcode = '22023';
  end if;

  if v_exam.status <> 'entry_open' and v_status.status <> 'returned' then
    raise exception 'Entry window closed for this subject' using errcode = '22023';
  end if;

  select * into v_exam_stream
  from public.exam_streams
  where exam_id = p_exam_id and stream_id = p_stream_id;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  v_is_marker := v_exam_stream.marker_profile_id = v_actor;

  if not v_is_admin and not v_is_marker then
    raise exception 'Not assigned as marker for this class' using errcode = '42501';
  end if;

  -- Every active student must have a mark OR be absent
  select count(*),
    coalesce(jsonb_agg(jsonb_build_object(
      'student_id', st.id,
      'full_name', st.full_name,
      'admission_number', st.admission_number
    )), '[]'::jsonb)
  into v_missing, v_missing_list
  from public.students st
  where st.current_stream_id = p_stream_id
    and st.status in ('active','suspended')
    and not exists (
      select 1 from public.marks m
      where m.exam_id = p_exam_id
        and m.stream_id = p_stream_id
        and m.subject_id = p_subject_id
        and m.student_id = st.id
        and (m.is_active = false or m.total_marks is not null)
    );

  if v_missing > 0 then
    raise exception 'Cannot submit: % student(s) missing marks', v_missing
      using errcode = '22023';
  end if;

  -- Transition
  update public.exam_subject_status
  set status = 'submitted',
      submitted_at = now(),
      submitted_by = v_actor,
      return_reason = null
  where id = v_status.id;

  insert into public.exam_reviews (
    exam_id, stream_id, subject_id, action, actor_profile_id
  ) values (
    p_exam_id, p_stream_id, p_subject_id, 'submitted', v_actor
  );

  -- Mark audit batches submitted
  update public.exam_audit_batches
  set submitted = true, session_ended_at = now()
  where exam_id = p_exam_id
    and stream_id = p_stream_id
    and subject_id = p_subject_id
    and marker_profile_id = v_actor
    and submitted = false;

  perform public.fn_permission_audit(
    'assessment.exam.subject_submitted', v_actor, null,
    format('exam:%s/stream:%s/subject:%s', p_exam_id, p_stream_id, p_subject_id),
    jsonb_build_object('missing_before_validation', 0)
  );

  -- Notify reviewer or admins
  select s.name into v_stream from public.academic_streams s where s.id = p_stream_id;
  select subj.name into v_subject from public.subjects subj where subj.id = p_subject_id;

  v_reviewer := v_exam_stream.reviewer_profile_id;

  if v_reviewer is not null then
    begin
      perform public.emit_notification(
        v_reviewer,
        'info',
        'Marks submitted for review',
        format('%s · %s · %s ready for review', v_exam.name, v_stream.name, v_subject.name),
        jsonb_build_object(
          'exam_id', p_exam_id,
          'stream_id', p_stream_id,
          'subject_id', p_subject_id
        ),
        format('/assessment/review/%s/%s/%s', p_exam_id, p_stream_id, p_subject_id)
      );
    exception when others then null;
    end;
  else
    for v_reviewer_user in
      select distinct ur.user_id
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.revoked_at is null
        and r.code in ('super_admin','principal','deputy')
    loop
      begin
        perform public.emit_notification(
          v_reviewer_user,
          'info',
          'Marks submitted for review',
          format('%s · %s · %s ready for review', v_exam.name, v_stream.name, v_subject.name),
          jsonb_build_object(
            'exam_id', p_exam_id,
            'stream_id', p_stream_id,
            'subject_id', p_subject_id
          ),
          format('/assessment/review/%s/%s/%s', p_exam_id, p_stream_id, p_subject_id)
        );
      exception when others then null;
      end;
    end loop;
  end if;

  perform pg_notify(
    'assessment_events',
    jsonb_build_object(
      'kind', 'exam.subject_submitted',
      'exam_id', p_exam_id,
      'stream_id', p_stream_id,
      'subject_id', p_subject_id
    )::text
  );

  return jsonb_build_object(
    'submitted', true,
    'submitted_at', now()
  );
end;
$$;

revoke all on function public.assessment_submit_subject(uuid, uuid, uuid) from public;
grant execute on function public.assessment_submit_subject(uuid, uuid, uuid) to authenticated;