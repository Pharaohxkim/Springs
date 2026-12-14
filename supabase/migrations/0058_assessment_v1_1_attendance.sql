-- 0036_assessment_v1_1_attendance.sql — Domain 4 v1.1 patch
-- Owner: Domain 4 freeze contract
-- Depends on: 0001–0035.
--
-- Adds:
--   • assessment_fetch_attendance_for_publish(student_id, term_id) helper
--   • Recreates assessment_publish_exam to include attendance summary per
--     student in the snapshot payload
--
-- Resolves D-05: Domain 4 report cards now render attendance from Domain 5.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.exams') is null then
    raise exception 'Domain 4 missing: exams';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'attendance_get_student_summary') then
    raise exception 'Domain 5 Part 5.1 missing: attendance_get_student_summary';
  end if;
end $$;

-- =============================================================================
-- 1. Attendance fetch helper
-- =============================================================================

create or replace function public.assessment_fetch_attendance_for_publish(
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
  v_result jsonb;
begin
  if to_regprocedure('public.attendance_get_student_summary(uuid,uuid)') is null then
    return null;
  end if;
  begin
    execute 'select public.attendance_get_student_summary($1, $2)'
      into v_result
      using p_student_id, p_term_id;
    return v_result;
  exception when others then
    return null;
  end;
end;
$$;

revoke all on function public.assessment_fetch_attendance_for_publish(uuid, uuid) from public;

-- =============================================================================
-- 2. Recreate assessment_publish_exam with attendance block
-- =============================================================================

create or replace function public.assessment_publish_exam(
  p_exam_id uuid,
  p_notes   text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor        uuid := auth.uid();
  v_exam         record;
  v_next_ver     int;
  v_version_id   uuid;
  v_version_no   int;
  v_unreviewed   int;
  v_stream       record;
  v_student      record;
  v_students_arr jsonb;
  v_subjects     jsonb;
  v_class_stats  jsonb;
  v_grade_dist   jsonb;
  v_payload      jsonb;
  v_scale_id     uuid;
  v_streams_done int := 0;
  v_rci_created  int := 0;
  v_code         text;
  v_admin_user   uuid;
  v_marker_user  uuid;
  v_readiness    jsonb;
begin
  if not public.has_permission(v_actor, 'assessment.exam.publish') then
    raise exception 'Missing assessment.exam.publish' using errcode = '42501';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;
  if v_exam.status <> 'review_in_progress' then
    raise exception 'Exam must be in review_in_progress to publish (current: %)', v_exam.status using errcode = '22023';
  end if;

  v_readiness := public.assessment_evaluate_exam_readiness(p_exam_id, 'open');
  if not (v_readiness->>'all_blocking_pass')::boolean then
    raise exception 'Readiness failed: %', v_readiness::text using errcode = '22023';
  end if;

  select count(*) into v_unreviewed
  from public.exam_subject_status
  where exam_id = p_exam_id and status in ('pending','in_progress','returned','submitted');
  if v_unreviewed > 0 then
    raise exception '% subject(s) not yet reviewed', v_unreviewed using errcode = '22023';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_next_ver
  from public.exam_versions where exam_id = p_exam_id;

  insert into public.exam_versions (exam_id, version_number, published_by, notes)
  values (p_exam_id, v_next_ver, v_actor, nullif(trim(p_notes), ''))
  returning id, version_number into v_version_id, v_version_no;

  update public.marks
  set version_id = v_version_id
  where exam_id = p_exam_id and version_id is null;

  update public.exam_subject_status
  set status = 'published'
  where exam_id = p_exam_id and status = 'reviewed';

  update public.exams
  set status = 'published', current_version_id = v_version_id
  where id = p_exam_id;

  select coalesce(
    s.default_grade_scale_id,
    (select id from public.grade_scales where is_default = true limit 1)
  ) into v_scale_id
  from public.assessment_settings s where s.id = 1;

  create temporary table _exam_totals on commit drop as
  select
    st.id as student_id,
    st.current_stream_id as stream_id,
    str.grade_id,
    st.full_name,
    st.admission_number,
    st.photo_url,
    sum(m.total_marks) filter (where m.is_active = true and m.total_marks is not null) as total_marks,
    sum(m.points) filter (where m.is_active = true and m.points is not null) as total_points,
    avg(m.percentage) filter (where m.is_active = true and m.total_marks is not null) as avg_pct
  from public.students st
  join public.academic_streams str on str.id = st.current_stream_id
  left join public.marks m on m.student_id = st.id
    and m.exam_id = p_exam_id and m.version_id = v_version_id
  where str.year_id = v_exam.year_id
    and st.status in ('active','suspended')
    and exists (select 1 from public.marks m2
      where m2.exam_id = p_exam_id and m2.student_id = st.id and m2.version_id = v_version_id)
  group by st.id, st.current_stream_id, str.grade_id, st.full_name, st.admission_number, st.photo_url;

  alter table _exam_totals
    add column stream_position int,
    add column stream_size int,
    add column grade_position int,
    add column grade_size int;

  update _exam_totals t
  set stream_position = sub.rank,
      stream_size = sub.total,
      grade_position = sub.grade_rank,
      grade_size = sub.grade_total
  from (
    select
      student_id,
      rank() over (partition by stream_id order by total_marks desc nulls last) as rank,
      count(*) over (partition by stream_id) as total,
      rank() over (partition by grade_id order by total_marks desc nulls last) as grade_rank,
      count(*) over (partition by grade_id) as grade_total
    from _exam_totals
  ) sub
  where sub.student_id = t.student_id;

  create temporary table _subject_stats on commit drop as
  select m.stream_id, m.subject_id,
         avg(m.total_marks) filter (where m.is_active = true and m.total_marks is not null) as class_mean
  from public.marks m
  where m.exam_id = p_exam_id and m.version_id = v_version_id
  group by m.stream_id, m.subject_id;

  create temporary table _subject_ranks on commit drop as
  select
    m.stream_id, m.subject_id, m.student_id,
    rank() over (partition by m.stream_id, m.subject_id order by m.total_marks desc nulls last) as rank
  from public.marks m
  where m.exam_id = p_exam_id and m.version_id = v_version_id
    and m.is_active = true and m.total_marks is not null;

  for v_stream in
    select s.id, s.name, s.grade_id, g.name as grade_name
    from public.academic_streams s
    join public.academic_grades g on g.id = s.grade_id
    where s.year_id = v_exam.year_id and s.is_active = true
  loop
    select coalesce(jsonb_object_agg(ss.subject_id::text, jsonb_build_object(
      'mean', round(ss.class_mean, 2),
      'count', (select count(*) from public.marks m where m.exam_id = p_exam_id and m.version_id = v_version_id and m.stream_id = v_stream.id and m.subject_id = ss.subject_id and m.is_active = true and m.total_marks is not null),
      'high', (select max(m.total_marks) from public.marks m where m.exam_id = p_exam_id and m.version_id = v_version_id and m.stream_id = v_stream.id and m.subject_id = ss.subject_id and m.is_active = true),
      'low', (select min(m.total_marks) from public.marks m where m.exam_id = p_exam_id and m.version_id = v_version_id and m.stream_id = v_stream.id and m.subject_id = ss.subject_id and m.is_active = true)
    )), '{}'::jsonb)
    into v_class_stats
    from _subject_stats ss where ss.stream_id = v_stream.id;

    v_students_arr := '[]'::jsonb;
    for v_student in
      select t.*, ec.class_teacher_comment, ec.principal_comment
      from _exam_totals t
      left join public.exam_comments ec on ec.exam_id = p_exam_id and ec.student_id = t.student_id
      where t.stream_id = v_stream.id
      order by t.stream_position nulls last, t.full_name
    loop
      select coalesce(jsonb_agg(jsonb_build_object(
        'subject_id', m.subject_id,
        'name', subj.name,
        'code', subj.code,
        'max_marks', es.total_max_marks,
        'total_marks', m.total_marks,
        'percentage', m.percentage,
        'grade', m.grade,
        'points', m.points,
        'rank', sr.rank,
        'deviation', case when m.total_marks is not null and ss.class_mean is not null
          then round(m.total_marks - ss.class_mean, 2) else null end,
        'comment', m.subject_comment,
        'teacher_name', (
          select srt.full_name from public.teaching_allocations ta
          join public.staff_records srt on srt.profile_id = ta.teacher_profile_id
          where ta.stream_id = m.stream_id and ta.subject_id = m.subject_id and ta.is_active = true
          limit 1
        ),
        'is_absent', not m.is_active
      ) order by subj.name), '[]'::jsonb)
      into v_subjects
      from public.marks m
      join public.subjects subj on subj.id = m.subject_id
      left join public.exam_subjects es on es.exam_id = m.exam_id and es.subject_id = m.subject_id
      left join _subject_ranks sr on sr.stream_id = m.stream_id and sr.subject_id = m.subject_id and sr.student_id = m.student_id
      left join _subject_stats ss on ss.stream_id = m.stream_id and ss.subject_id = m.subject_id
      where m.exam_id = p_exam_id and m.stream_id = v_stream.id
        and m.student_id = v_student.student_id and m.version_id = v_version_id;

      v_students_arr := v_students_arr || jsonb_build_array(jsonb_build_object(
        'student_id', v_student.student_id,
        'full_name', v_student.full_name,
        'admission_number', v_student.admission_number,
        'photo_url', v_student.photo_url,
        'total_marks', v_student.total_marks,
        'total_points', v_student.total_points,
        'avg_pct', round(v_student.avg_pct, 2),
        'mean_grade', case when v_student.avg_pct is not null
          then (public.assessment_compute_grade(v_scale_id, v_student.avg_pct))->>'grade'
          else null end,
        'stream_position', v_student.stream_position,
        'stream_size', v_student.stream_size,
        'grade_position', v_student.grade_position,
        'grade_size', v_student.grade_size,
        'subjects', v_subjects,
        -- v1.1: attendance summary embedded from Domain 5
        'attendance_summary', public.assessment_fetch_attendance_for_publish(v_student.student_id, v_exam.term_id),
        'class_teacher_comment', v_student.class_teacher_comment,
        'principal_comment', v_student.principal_comment
      ));
    end loop;

    select coalesce(jsonb_object_agg(grade, cnt), '{}'::jsonb)
    into v_grade_dist
    from (
      select (public.assessment_compute_grade(v_scale_id, avg_pct))->>'grade' as grade, count(*)::int as cnt
      from _exam_totals where stream_id = v_stream.id and avg_pct is not null group by 1
    ) x;

    v_payload := jsonb_build_object(
      'exam_meta', jsonb_build_object('id', v_exam.id, 'name', v_exam.name, 'exam_type', v_exam.exam_type),
      'stream_meta', jsonb_build_object(
        'id', v_stream.id, 'name', v_stream.name,
        'grade_id', v_stream.grade_id, 'grade_name', v_stream.grade_name
      ),
      'grade_meta', jsonb_build_object(
        'student_count', jsonb_array_length(v_students_arr),
        'average_total_marks', (select round(avg(total_marks), 2) from _exam_totals where stream_id = v_stream.id)
      ),
      'class_stats', v_class_stats,
      'students', v_students_arr,
      'grade_distribution', v_grade_dist
    );

    insert into public.exam_snapshots (exam_id, stream_id, version_id, payload)
    values (p_exam_id, v_stream.id, v_version_id, v_payload);

    v_streams_done := v_streams_done + 1;
  end loop;

  for v_student in
    select distinct student_id, stream_id
    from public.marks
    where exam_id = p_exam_id and version_id = v_version_id
  loop
    v_code := public.assessment_generate_verification_code();
    insert into public.report_card_instances (
      exam_id, student_id, stream_id, version_id, verification_code, verification_url
    ) values (
      p_exam_id, v_student.student_id, v_student.stream_id, v_version_id,
      v_code, 'https://verify.springs.ac.ke/r/' || v_code
    );
    v_rci_created := v_rci_created + 1;
  end loop;

  for v_admin_user in
    select distinct ur.user_id
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.revoked_at is null and r.code in ('super_admin','principal','deputy')
  loop
    begin
      perform public.emit_notification(
        v_admin_user, 'success',
        format('Exam published: %s v%s', v_exam.name, v_version_no),
        format('%s classes · %s report cards created', v_streams_done, v_rci_created),
        jsonb_build_object('exam_id', p_exam_id, 'version_id', v_version_id),
        format('/assessment/exams/%s?tab=versions', p_exam_id)
      );
    exception when others then null;
    end;
  end loop;

  for v_marker_user in
    select distinct marker_profile_id from public.exam_streams
    where exam_id = p_exam_id and marker_profile_id is not null
  loop
    begin
      perform public.emit_notification(
        v_marker_user, 'info',
        format('%s published', v_exam.name),
        'Your entries are now part of the published exam.',
        jsonb_build_object('exam_id', p_exam_id, 'version_id', v_version_id),
        format('/assessment/exams/%s', p_exam_id)
      );
    exception when others then null;
    end;
  end loop;

  perform public.fn_permission_audit(
    'assessment.exam.published', v_actor, null, 'exam:' || p_exam_id::text,
    jsonb_build_object(
      'version_id', v_version_id, 'version_number', v_version_no,
      'streams_snapshotted', v_streams_done,
      'report_cards_created', v_rci_created,
      'notes', p_notes,
      'includes_attendance', true
    )
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object(
      'kind', 'exam.published', 'exam_id', p_exam_id,
      'version_id', v_version_id, 'version_number', v_version_no
    )::text
  );

  return jsonb_build_object(
    'version_id', v_version_id,
    'version_number', v_version_no,
    'streams_snapshotted', v_streams_done,
    'report_cards_created', v_rci_created
  );
end;
$$;

revoke all on function public.assessment_publish_exam(uuid, text) from public;
grant execute on function public.assessment_publish_exam(uuid, text) to authenticated;