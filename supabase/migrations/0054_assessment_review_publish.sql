-- 0032_assessment_review_publish.sql — Domain 4 Part 4.4
-- Owner: Domain 4 freeze contract
-- Depends on: 0001–0031.
--
-- Adds:
--   • report_card_instances.version_id + revised unique index
--   • Verification code generator
--   • 9 RPCs for review, publish, reopen, and version history

do $$
begin
  if to_regclass('public.exam_snapshots') is null then
    raise exception 'Part 4.1 missing: exam_snapshots';
  end if;
  if to_regclass('public.report_card_instances') is null then
    raise exception 'Part 4.1 missing: report_card_instances';
  end if;
end $$;

-- =============================================================================
-- 1. report_card_instances: version_id + revised unique
-- =============================================================================

alter table public.report_card_instances
  add column if not exists version_id uuid references public.exam_versions(id) on delete cascade;

drop index if exists public.rci_uniq;
create unique index if not exists rci_version_uniq
  on public.report_card_instances (exam_id, student_id, version_id)
  where version_id is not null;

-- =============================================================================
-- 2. Verification code generator
-- =============================================================================

create or replace function public.assessment_generate_verification_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alphabet text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_code     text;
  i          int;
  v_attempt  int := 0;
begin
  loop
    v_attempt := v_attempt + 1;
    if v_attempt > 20 then
      raise exception 'Could not generate unique verification code after 20 attempts';
    end if;
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    if not exists (select 1 from public.report_card_instances where verification_code = v_code) then
      return v_code;
    end if;
  end loop;
end;
$$;

revoke all on function public.assessment_generate_verification_code() from public;

-- =============================================================================
-- 3. Review queue
-- =============================================================================

create or replace function public.assessment_list_review_queue(p_exam_id uuid)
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
begin
  if not public.has_permission(v_actor, 'assessment.exam.review_marks') then
    raise exception 'Missing assessment.exam.review_marks' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'exam_id', ess.exam_id,
      'stream_id', ess.stream_id,
      'stream_name', str.name,
      'grade_id', str.grade_id,
      'grade_name', gr.name,
      'grade_sequence', gr.sequence,
      'subject_id', ess.subject_id,
      'subject_name', subj.name,
      'subject_code', subj.code,
      'subject_color', subj.color,
      'status', ess.status,
      'submitted_at', ess.submitted_at,
      'submitted_by_name', submitter_ip.full_name,
      'reviewed_at', ess.reviewed_at,
      'reviewed_by_name', reviewer_ip.full_name,
      'returned_at', ess.returned_at,
      'return_reason', ess.return_reason,
      'reviewer_profile_id', es.reviewer_profile_id,
      'total_students',
        (select count(*)::int from public.students
         where current_stream_id = ess.stream_id and status in ('active','suspended')),
      'entered_count',
        (select count(*)::int from public.marks m
         where m.exam_id = p_exam_id and m.stream_id = ess.stream_id
           and m.subject_id = ess.subject_id and m.is_active = true and m.total_marks is not null),
      'class_mean',
        (select round(avg(m.total_marks), 2) from public.marks m
         where m.exam_id = p_exam_id and m.stream_id = ess.stream_id
           and m.subject_id = ess.subject_id and m.is_active = true and m.total_marks is not null)
    ) order by gr.sequence, str.name, subj.name)
    from public.exam_subject_status ess
    join public.academic_streams str on str.id = ess.stream_id
    join public.academic_grades gr on gr.id = str.grade_id
    join public.subjects subj on subj.id = ess.subject_id
    left join public.exam_streams es on es.exam_id = ess.exam_id and es.stream_id = ess.stream_id
    left join public.identity_profiles submitter_ip on submitter_ip.id = ess.submitted_by
    left join public.identity_profiles reviewer_ip on reviewer_ip.id = ess.reviewed_by
    where ess.exam_id = p_exam_id
      and ess.status in ('submitted','reviewed','returned','published')
      and (v_is_admin or es.reviewer_profile_id = v_actor or es.reviewer_profile_id is null)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_review_queue(uuid) from public;
grant execute on function public.assessment_list_review_queue(uuid) to authenticated;

-- =============================================================================
-- 4. Review detail
-- =============================================================================

create or replace function public.assessment_get_review_detail(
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
  v_exam        record;
  v_stream      record;
  v_subject     record;
  v_exam_subj   record;
  v_status      record;
  v_roster      jsonb;
  v_stats       jsonb;
  v_history     jsonb;
  v_dist        jsonb;
  v_class_mean  numeric;
begin
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;

  select str.*, gr.name as grade_name
  into v_stream
  from public.academic_streams str
  join public.academic_grades gr on gr.id = str.grade_id
  where str.id = p_stream_id;

  select subj.* into v_subject from public.subjects subj where subj.id = p_subject_id;
  if v_subject.id is null then
    raise exception 'Subject not found' using errcode = '02000';
  end if;

  select * into v_exam_subj
  from public.exam_subjects
  where exam_id = p_exam_id and subject_id = p_subject_id;

  select * into v_status
  from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status not found' using errcode = '02000';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  if not v_is_admin and not public.has_permission(v_actor, 'assessment.exam.review_marks') then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select round(avg(total_marks), 2) into v_class_mean
  from public.marks
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id
    and is_active = true and total_marks is not null;

  -- Roster with rank and deviation
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_id', b.student_id,
    'admission_number', b.admission_number,
    'full_name', b.full_name,
    'photo_url', b.photo_url,
    'total_marks', b.total_marks,
    'percentage', b.percentage,
    'grade', b.grade,
    'points', b.points,
    'subject_comment', b.subject_comment,
    'is_absent', case when b.mark_id is null then false else not b.is_active end,
    'has_mark', b.mark_id is not null,
    'rank', case when b.total_marks is not null and b.is_active = true
      then (select count(*)+1 from public.marks m2
            where m2.exam_id = p_exam_id and m2.stream_id = p_stream_id
              and m2.subject_id = p_subject_id and m2.is_active = true
              and m2.total_marks > b.total_marks)
      else null end,
    'deviation', case when b.total_marks is not null and v_class_mean is not null and b.is_active = true
      then round(b.total_marks - v_class_mean, 2) else null end
  ) order by b.full_name), '[]'::jsonb)
  into v_roster
  from (
    select
      st.id as student_id, st.admission_number, st.full_name, st.photo_url,
      m.id as mark_id, m.total_marks, m.percentage, m.grade, m.points, m.subject_comment, m.is_active
    from public.students st
    left join public.marks m on m.student_id = st.id
      and m.exam_id = p_exam_id and m.stream_id = p_stream_id and m.subject_id = p_subject_id
    where st.current_stream_id = p_stream_id and st.status in ('active','suspended')
  ) b;

  -- Stats
  select jsonb_build_object(
    'total', count(*)::int,
    'entered', count(*) filter (where mark_id is not null and is_active = true and total_marks is not null)::int,
    'absent', count(*) filter (where mark_id is not null and is_active = false)::int,
    'missing', count(*) filter (where mark_id is null or (is_active = true and total_marks is null))::int,
    'mean', v_class_mean,
    'high', max(total_marks) filter (where is_active = true),
    'low',  min(total_marks) filter (where is_active = true)
  )
  into v_stats
  from (
    select m.id as mark_id, m.total_marks, m.is_active
    from public.students st
    left join public.marks m on m.student_id = st.id
      and m.exam_id = p_exam_id and m.stream_id = p_stream_id and m.subject_id = p_subject_id
    where st.current_stream_id = p_stream_id and st.status in ('active','suspended')
  ) x;

  select coalesce(jsonb_object_agg(grade, cnt), '{}'::jsonb)
  into v_dist
  from (
    select m.grade, count(*)::int as cnt
    from public.marks m
    join public.students st on st.id = m.student_id
    where m.exam_id = p_exam_id and m.stream_id = p_stream_id and m.subject_id = p_subject_id
      and m.is_active = true and m.grade is not null
      and st.current_stream_id = p_stream_id and st.status in ('active','suspended')
    group by m.grade
  ) y;

  v_stats := jsonb_set(v_stats, '{distribution}', v_dist);

  -- Review history
  select coalesce(jsonb_agg(jsonb_build_object(
    'action', er.action,
    'actor_name', ip.full_name,
    'reason', er.reason,
    'created_at', er.created_at
  ) order by er.created_at desc), '[]'::jsonb)
  into v_history
  from public.exam_reviews er
  left join public.identity_profiles ip on ip.id = er.actor_profile_id
  where er.exam_id = p_exam_id and er.stream_id = p_stream_id and er.subject_id = p_subject_id;

  return jsonb_build_object(
    'exam', jsonb_build_object('id', v_exam.id, 'name', v_exam.name, 'status', v_exam.status),
    'stream', jsonb_build_object('id', v_stream.id, 'name', v_stream.name, 'grade_name', v_stream.grade_name),
    'subject', jsonb_build_object(
      'id', v_subject.id, 'name', v_subject.name, 'code', v_subject.code, 'color', v_subject.color,
      'max_marks', v_exam_subj.max_marks, 'has_sections', v_exam_subj.has_sections
    ),
    'status', jsonb_build_object(
      'status', v_status.status,
      'submitted_at', v_status.submitted_at,
      'submitted_by_name', (select full_name from public.identity_profiles where id = v_status.submitted_by),
      'reviewed_at', v_status.reviewed_at,
      'reviewed_by_name', (select full_name from public.identity_profiles where id = v_status.reviewed_by),
      'returned_at', v_status.returned_at,
      'return_reason', v_status.return_reason
    ),
    'roster', v_roster,
    'stats', v_stats,
    'review_history', v_history
  );
end;
$$;

revoke all on function public.assessment_get_review_detail(uuid, uuid, uuid) from public;
grant execute on function public.assessment_get_review_detail(uuid, uuid, uuid) to authenticated;

-- =============================================================================
-- 5. Approve / Return / Waive
-- =============================================================================

create or replace function public.assessment_approve_subject(
  p_exam_id    uuid,
  p_stream_id  uuid,
  p_subject_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_status    record;
  v_exam      record;
  v_stream    record;
  v_subject   record;
  v_marker_id uuid;
begin
  if not public.has_permission(v_actor, 'assessment.exam.review_marks') then
    raise exception 'Missing assessment.exam.review_marks' using errcode = '42501';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;

  select * into v_status from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status not found' using errcode = '02000';
  end if;
  if v_status.status <> 'submitted' then
    raise exception 'Can only approve submitted entries (current: %)', v_status.status using errcode = '22023';
  end if;

  update public.exam_subject_status
  set status = 'reviewed', reviewed_at = now(), reviewed_by = v_actor
  where id = v_status.id;

  insert into public.exam_reviews (exam_id, stream_id, subject_id, action, actor_profile_id)
  values (p_exam_id, p_stream_id, p_subject_id, 'approved', v_actor);

  select marker_profile_id into v_marker_id from public.exam_streams
  where exam_id = p_exam_id and stream_id = p_stream_id;
  if v_marker_id is not null then
    select name into v_stream from public.academic_streams where id = p_stream_id;
    select name into v_subject from public.subjects where id = p_subject_id;
    begin
      perform public.emit_notification(
        v_marker_id, 'success',
        'Marks approved',
        format('%s · %s · %s approved', v_exam.name, v_stream.name, v_subject.name),
        jsonb_build_object('exam_id', p_exam_id, 'stream_id', p_stream_id, 'subject_id', p_subject_id),
        format('/assessment/entry/%s/%s/%s', p_exam_id, p_stream_id, p_subject_id)
      );
    exception when others then null;
    end;
  end if;

  perform public.fn_permission_audit(
    'assessment.exam.review_approved', v_actor, null,
    format('exam:%s/stream:%s/subject:%s', p_exam_id, p_stream_id, p_subject_id),
    '{}'::jsonb
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.review_approved',
      'exam_id',p_exam_id,'stream_id',p_stream_id,'subject_id',p_subject_id)::text
  );
end;
$$;

revoke all on function public.assessment_approve_subject(uuid, uuid, uuid) from public;
grant execute on function public.assessment_approve_subject(uuid, uuid, uuid) to authenticated;

create or replace function public.assessment_return_subject(
  p_exam_id    uuid,
  p_stream_id  uuid,
  p_subject_id uuid,
  p_reason     text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_status    record;
  v_exam      record;
  v_stream    record;
  v_subject   record;
  v_marker_id uuid;
begin
  if not public.has_permission(v_actor, 'assessment.exam.review_marks') then
    raise exception 'Missing assessment.exam.review_marks' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Return reason required (>= 10 chars)' using errcode = '22023';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;
  if v_exam.status in ('published','cancelled') then
    raise exception 'Exam is %', v_exam.status using errcode = '22023';
  end if;

  select * into v_status from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status not found' using errcode = '02000';
  end if;
  if v_status.status <> 'submitted' then
    raise exception 'Can only return submitted entries (current: %)', v_status.status using errcode = '22023';
  end if;

  update public.exam_subject_status
  set status = 'returned',
      returned_at = now(),
      returned_by = v_actor,
      return_reason = p_reason,
      submitted_at = null,
      submitted_by = null
  where id = v_status.id;

  insert into public.exam_reviews (exam_id, stream_id, subject_id, action, actor_profile_id, reason)
  values (p_exam_id, p_stream_id, p_subject_id, 'returned', v_actor, p_reason);

  select marker_profile_id into v_marker_id from public.exam_streams
  where exam_id = p_exam_id and stream_id = p_stream_id;
  if v_marker_id is not null then
    select name into v_stream from public.academic_streams where id = p_stream_id;
    select name into v_subject from public.subjects where id = p_subject_id;
    begin
      perform public.emit_notification(
        v_marker_id, 'warning',
        'Marks returned for correction',
        format('%s · %s · %s — %s', v_exam.name, v_stream.name, v_subject.name, p_reason),
        jsonb_build_object('exam_id', p_exam_id, 'stream_id', p_stream_id, 'subject_id', p_subject_id),
        format('/assessment/entry/%s/%s/%s', p_exam_id, p_stream_id, p_subject_id)
      );
    exception when others then null;
    end;
  end if;

  perform public.fn_permission_audit(
    'assessment.exam.review_returned', v_actor, null,
    format('exam:%s/stream:%s/subject:%s', p_exam_id, p_stream_id, p_subject_id),
    jsonb_build_object('reason', p_reason)
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.review_returned',
      'exam_id',p_exam_id,'stream_id',p_stream_id,'subject_id',p_subject_id)::text
  );
end;
$$;

revoke all on function public.assessment_return_subject(uuid, uuid, uuid, text) from public;
grant execute on function public.assessment_return_subject(uuid, uuid, uuid, text) to authenticated;

create or replace function public.assessment_waive_subject(
  p_exam_id    uuid,
  p_stream_id  uuid,
  p_subject_id uuid,
  p_reason     text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_status record;
  v_exam   record;
begin
  if not public.has_permission(v_actor, 'assessment.exam.review_marks') then
    raise exception 'Missing assessment.exam.review_marks' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 20 then
    raise exception 'Waive reason required (>= 20 chars)' using errcode = '22023';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;

  select * into v_status from public.exam_subject_status
  where exam_id = p_exam_id and stream_id = p_stream_id and subject_id = p_subject_id;
  if v_status.id is null then
    raise exception 'Subject status not found' using errcode = '02000';
  end if;
  if v_status.status <> 'submitted' then
    raise exception 'Can only waive submitted entries (current: %)', v_status.status using errcode = '22023';
  end if;

  update public.exam_subject_status
  set status = 'reviewed', reviewed_at = now(), reviewed_by = v_actor
  where id = v_status.id;

  insert into public.exam_reviews (exam_id, stream_id, subject_id, action, actor_profile_id, reason)
  values (p_exam_id, p_stream_id, p_subject_id, 'waived', v_actor, p_reason);

  perform public.fn_permission_audit(
    'assessment.exam.review_waived', v_actor, null,
    format('exam:%s/stream:%s/subject:%s', p_exam_id, p_stream_id, p_subject_id),
    jsonb_build_object('reason', p_reason)
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.review_waived',
      'exam_id',p_exam_id,'stream_id',p_stream_id,'subject_id',p_subject_id)::text
  );
end;
$$;

revoke all on function public.assessment_waive_subject(uuid, uuid, uuid, text) from public;
grant execute on function public.assessment_waive_subject(uuid, uuid, uuid, text) to authenticated;

-- =============================================================================
-- 6. Version history + snapshots
-- =============================================================================

create or replace function public.assessment_list_versions(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', ev.id,
      'version_number', ev.version_number,
      'published_at', ev.published_at,
      'published_by_name', ip.full_name,
      'notes', ev.notes,
      'snapshot_count', (select count(*)::int from public.exam_snapshots es where es.version_id = ev.id),
      'report_card_count', (select count(*)::int from public.report_card_instances rci where rci.version_id = ev.id),
      'is_current', ev.id = (select current_version_id from public.exams where id = p_exam_id)
    ) order by ev.version_number desc)
    from public.exam_versions ev
    left join public.identity_profiles ip on ip.id = ev.published_by
    where ev.exam_id = p_exam_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_versions(uuid) from public;
grant execute on function public.assessment_list_versions(uuid) to authenticated;

create or replace function public.assessment_get_version_snapshot(p_version_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_version record;
  v_streams jsonb;
begin
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  select * into v_version from public.exam_versions where id = p_version_id;
  if v_version.id is null then
    raise exception 'Version not found' using errcode = '02000';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'stream_id', es.stream_id,
    'stream_name', str.name,
    'grade_name', gr.name,
    'payload', es.payload
  ) order by gr.sequence, str.name), '[]'::jsonb)
  into v_streams
  from public.exam_snapshots es
  join public.academic_streams str on str.id = es.stream_id
  join public.academic_grades gr on gr.id = str.grade_id
  where es.version_id = p_version_id;

  return jsonb_build_object(
    'version', jsonb_build_object(
      'id', v_version.id,
      'version_number', v_version.version_number,
      'published_at', v_version.published_at,
      'notes', v_version.notes
    ),
    'exam_id', v_version.exam_id,
    'streams', v_streams
  );
end;
$$;

revoke all on function public.assessment_get_version_snapshot(uuid) from public;
grant execute on function public.assessment_get_version_snapshot(uuid) to authenticated;

-- =============================================================================
-- 7. Publish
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

  -- Temp tables for exam-wide aggregates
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
      'notes', p_notes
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

-- =============================================================================
-- 8. Reopen
-- =============================================================================

create or replace function public.assessment_reopen_exam(
  p_exam_id uuid,
  p_reason  text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_exam        record;
  v_old_version uuid;
  v_marks_freed int;
  v_marker_user uuid;
begin
  if not public.has_permission(v_actor, 'assessment.exam.reopen_window') then
    raise exception 'Missing assessment.exam.reopen_window' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;
  if v_exam.status <> 'published' then
    raise exception 'Only published exams can be reopened (current: %)', v_exam.status using errcode = '22023';
  end if;

  v_old_version := v_exam.current_version_id;

  update public.marks
  set version_id = null
  where exam_id = p_exam_id and version_id = v_old_version;
  get diagnostics v_marks_freed = row_count;

  update public.exam_subject_status
  set status = 'in_progress'
  where exam_id = p_exam_id and status = 'published';

  update public.exams
  set status = 'entry_open', current_version_id = null
  where id = p_exam_id;

  for v_marker_user in
    select distinct marker_profile_id from public.exam_streams
    where exam_id = p_exam_id and marker_profile_id is not null
  loop
    begin
      perform public.emit_notification(
        v_marker_user, 'warning',
        format('%s reopened', v_exam.name),
        format('Reason: %s', p_reason),
        jsonb_build_object('exam_id', p_exam_id),
        format('/assessment/exams/%s', p_exam_id)
      );
    exception when others then null;
    end;
  end loop;

  perform public.fn_permission_audit(
    'assessment.exam.reopened', v_actor, null, 'exam:' || p_exam_id::text,
    jsonb_build_object(
      'previous_version_id', v_old_version,
      'marks_freed', v_marks_freed,
      'reason', p_reason
    )
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.reopened','exam_id',p_exam_id)::text
  );

  return jsonb_build_object(
    'previous_version_id', v_old_version,
    'marks_freed', v_marks_freed
  );
end;
$$;

revoke all on function public.assessment_reopen_exam(uuid, text) from public;
grant execute on function public.assessment_reopen_exam(uuid, text) to authenticated;