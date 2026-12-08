-- 0031_assessment_entry_patches.sql — Domain 4 Part 4.3B
-- Small refinement to 4.3A's assessment_save_marks_batch.
--
-- Rationale: the entry page needs to persist partial state — a cleared cell,
-- a section entered but not all sections yet, an intermediate keystroke. The
-- original 4.3A rejected null marks; 4.3B accepts them and stores them as
-- "not entered" (total_marks = NULL, is_active = true). Submission still
-- requires every roster student to have total_marks IS NOT NULL OR is_absent.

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
  v_mark_id     uuid;
  v_sec_count   int;
  v_all_complete boolean;
begin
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
  if v_exam.status <> 'entry_open' and v_status.status <> 'returned' then
    raise exception 'Entry window closed for this subject' using errcode = '22023';
  end if;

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
      if not exists (
        select 1 from public.students
        where id = v_row.student_id
          and current_stream_id = p_stream_id
          and status in ('active','suspended')
      ) then
        raise exception 'Student not in roster';
      end if;

      -- Absence path
      if coalesce(v_row.is_absent, false) then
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
          raw_marks = null, sections = '[]'::jsonb,
          total_marks = null, percentage = null, grade = null, points = null,
          subject_comment = excluded.subject_comment,
          is_active = false, entered_by = v_actor, updated_at = now()
        returning id into v_mark_id;

        v_saved := v_saved + 1;
        v_changes := v_changes || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id, 'is_absent', true
        ));
        v_updated := v_updated || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id, 'mark_id', v_mark_id,
          'raw_marks', null, 'sections', '[]'::jsonb,
          'total_marks', null, 'percentage', null, 'grade', null, 'points', null,
          'is_absent', true
        ));
        continue;
      end if;

      -- Compute completeness
      if v_exam_subj.has_sections then
        v_all_complete := true;
        v_sec_count := coalesce(jsonb_array_length(v_row.sections), 0);
        if v_sec_count = 0 then
          v_all_complete := false;
        else
          for i in 0..(v_sec_count - 1) loop
            select * into v_section from jsonb_to_record(v_row.sections->i) as x(label text, marks numeric);
            if v_section.marks is null then
              v_all_complete := false;
              exit;
            end if;
          end loop;
        end if;
      else
        v_all_complete := v_row.raw_marks is not null;
      end if;

      if not v_all_complete then
        -- Partial state: persist the current values with no computed grade
        insert into public.marks (
          exam_id, stream_id, subject_id, student_id,
          raw_marks, sections, total_marks, percentage, grade, points,
          subject_comment, entered_by, is_active
        ) values (
          p_exam_id, p_stream_id, p_subject_id, v_row.student_id,
          case when v_exam_subj.has_sections then null else v_row.raw_marks end,
          coalesce(v_row.sections, '[]'::jsonb),
          null, null, null, null,
          v_row.subject_comment, v_actor, true
        )
        on conflict (exam_id, stream_id, subject_id, student_id) do update set
          raw_marks = case when v_exam_subj.has_sections then null else excluded.raw_marks end,
          sections = excluded.sections,
          total_marks = null, percentage = null, grade = null, points = null,
          subject_comment = excluded.subject_comment,
          is_active = true, entered_by = v_actor, updated_at = now()
        returning id into v_mark_id;

        v_saved := v_saved + 1;
        v_updated := v_updated || jsonb_build_array(jsonb_build_object(
          'student_id', v_row.student_id, 'mark_id', v_mark_id,
          'raw_marks', case when v_exam_subj.has_sections then null else v_row.raw_marks end,
          'sections', coalesce(v_row.sections, '[]'::jsonb),
          'total_marks', null, 'percentage', null, 'grade', null, 'points', null,
          'is_absent', false
        ));
        continue;
      end if;

      -- Complete: compute
      if v_exam_subj.has_sections then
        if jsonb_array_length(v_row.sections) <> jsonb_array_length(v_exam_subj.sections) then
          raise exception 'Section count mismatch (expected %, got %)',
            jsonb_array_length(v_exam_subj.sections), jsonb_array_length(v_row.sections);
        end if;

        v_total := 0;
        for i in 0..(jsonb_array_length(v_row.sections) - 1) loop
          select * into v_section from jsonb_to_record(v_row.sections->i) as x(label text, marks numeric);
          select * into v_section_cfg from jsonb_to_record(v_exam_subj.sections->i) as y(label text, max_marks numeric);

          if v_section.marks is null or v_section.marks < 0 or v_section.marks > v_section_cfg.max_marks then
            raise exception 'Section % marks out of range (0–%)',
              coalesce(v_section.label, i+1), v_section_cfg.max_marks;
          end if;

          v_total := v_total + v_section.marks;
        end loop;
      else
        if v_row.raw_marks < 0 or v_row.raw_marks > v_exam_subj.max_marks then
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
        v_total, v_percentage, v_grade_obj->>'grade',
        (v_grade_obj->>'points')::smallint,
        v_row.subject_comment, v_actor, true
      )
      on conflict (exam_id, stream_id, subject_id, student_id) do update set
        raw_marks = case when v_exam_subj.has_sections then null else excluded.raw_marks end,
        sections = excluded.sections,
        total_marks = excluded.total_marks, percentage = excluded.percentage,
        grade = excluded.grade, points = excluded.points,
        subject_comment = excluded.subject_comment,
        is_active = true, entered_by = v_actor, updated_at = now()
      returning id into v_mark_id;

      v_saved := v_saved + 1;
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'student_id', v_row.student_id,
        'raw_marks', v_row.raw_marks, 'is_absent', false
      ));
      v_updated := v_updated || jsonb_build_array(jsonb_build_object(
        'student_id', v_row.student_id, 'mark_id', v_mark_id,
        'raw_marks', case when v_exam_subj.has_sections then null else v_row.raw_marks end,
        'sections', coalesce(v_row.sections, '[]'::jsonb),
        'total_marks', v_total, 'percentage', v_percentage,
        'grade', v_grade_obj->>'grade', 'points', (v_grade_obj->>'points')::smallint,
        'is_absent', false
      ));
    exception when others then
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object(
        'student_id', v_row.student_id,
        'error', sqlerrm
      ));
    end;
  end loop;

  if v_saved > 0 then
    if v_status.status = 'pending' then
      update public.exam_subject_status
      set status = 'in_progress', last_marked_at = now()
      where id = v_status.id;
    elsif v_status.status = 'returned' then
      update public.exam_subject_status
      set status = 'in_progress', last_marked_at = now()
      where id = v_status.id;
    else
      update public.exam_subject_status
      set last_marked_at = now()
      where id = v_status.id;
    end if;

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