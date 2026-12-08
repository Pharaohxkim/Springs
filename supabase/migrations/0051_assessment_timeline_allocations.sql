-- 0029_assessment_timeline_allocations.sql — Domain 4 Part 4.2
-- Owner: Domain 4 freeze contract
-- Depends on: 0001–0028.
--
-- Adds:
--   • assessment_transition_exam — state machine with readiness gates
--   • assessment_seed_exam_data — idempotent seeding of exam_streams,
--     exam_subjects, exam_subject_status
--   • Marker + reviewer assignment RPCs with dual-assignment enforcement
--   • Readiness framework (parallel to Phase N's term framework)
--   • 5 readiness evaluator RPCs registered by 0028
--   • 9 RPCs total

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.exams') is null then
    raise exception 'Part 4.1 missing: exams';
  end if;
  if to_regclass('public.exam_streams') is null then
    raise exception 'Part 4.1 missing: exam_streams';
  end if;
  if to_regclass('public.assessment_exam_readiness_checks') is null then
    raise exception 'Part 4.1 missing: assessment_exam_readiness_checks';
  end if;
end $$;

-- =============================================================================
-- 1. Prevent status changes via assessment_update_exam
-- =============================================================================

create or replace function public.assessment_update_exam(
  p_id    uuid,
  p_patch jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'assessment.exam.schedule') then
    raise exception 'Missing assessment.exam.schedule' using errcode = '42501';
  end if;
  if p_patch ? 'status' then
    raise exception 'Use assessment_transition_exam for status changes' using errcode = '22023';
  end if;
  if not exists (select 1 from public.exams where id = p_id) then
    raise exception 'Exam not found' using errcode = '02000';
  end if;

  update public.exams set
    name = coalesce(nullif(trim(p_patch->>'name'), ''), name),
    entry_open_at = case when p_patch ? 'entry_open_at'
      then nullif(p_patch->>'entry_open_at','')::timestamptz else entry_open_at end,
    entry_close_at = case when p_patch ? 'entry_close_at'
      then nullif(p_patch->>'entry_close_at','')::timestamptz else entry_close_at end,
    review_open_at = case when p_patch ? 'review_open_at'
      then nullif(p_patch->>'review_open_at','')::timestamptz else review_open_at end,
    review_close_at = case when p_patch ? 'review_close_at'
      then nullif(p_patch->>'review_close_at','')::timestamptz else review_close_at end
  where id = p_id;

  perform public.fn_permission_audit(
    'assessment.exam.updated', v_actor, null, 'exam:' || p_id::text,
    jsonb_build_object('patch_keys', (select jsonb_agg(k) from jsonb_object_keys(p_patch) k))
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.updated','exam_id',p_id)::text
  );
end;
$$;

-- =============================================================================
-- 2. Seeding RPC
-- =============================================================================

create or replace function public.assessment_seed_exam_data(p_exam_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor         uuid := auth.uid();
  v_year_id       uuid;
  v_default_max   smallint;
  v_streams_added int;
  v_subjects_added int;
  v_status_added  int;
begin
  if not (
    public.has_permission(v_actor, 'assessment.exam.schedule')
    or public.has_permission(v_actor, 'assessment.exam.create')
  ) then
    raise exception 'Missing assessment.exam.schedule' using errcode = '42501';
  end if;

  select year_id into v_year_id from public.exams where id = p_exam_id;
  if v_year_id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;

  select default_max_marks_per_subject into v_default_max
  from public.assessment_settings where id = 1;

  -- exam_streams
  with inserted as (
    insert into public.exam_streams (exam_id, stream_id)
    select p_exam_id, s.id
    from public.academic_streams s
    where s.year_id = v_year_id and s.is_active = true
    on conflict (exam_id, stream_id) do nothing
    returning 1
  )
  select count(*)::int into v_streams_added from inserted;

  -- exam_subjects (distinct subjects across all active streams' grade curricula)
  with inserted as (
    insert into public.exam_subjects
      (exam_id, subject_id, max_marks, has_sections, sections, total_max_marks)
    select distinct
      p_exam_id, sg.subject_id, v_default_max, false, '[]'::jsonb, v_default_max
    from public.academic_streams s
    join public.subject_grades sg on sg.grade_id = s.grade_id
    join public.subjects subj on subj.id = sg.subject_id and subj.is_active = true
    where s.year_id = v_year_id and s.is_active = true
    on conflict (exam_id, subject_id) do nothing
    returning 1
  )
  select count(*)::int into v_subjects_added from inserted;

  -- exam_subject_status (per class × subject in the class's grade curriculum)
  with inserted as (
    insert into public.exam_subject_status (exam_id, stream_id, subject_id)
    select p_exam_id, s.id, sg.subject_id
    from public.academic_streams s
    join public.subject_grades sg on sg.grade_id = s.grade_id
    join public.subjects subj on subj.id = sg.subject_id and subj.is_active = true
    where s.year_id = v_year_id and s.is_active = true
      and exists (
        select 1 from public.exam_subjects es
        where es.exam_id = p_exam_id and es.subject_id = sg.subject_id
      )
    on conflict (exam_id, stream_id, subject_id) do nothing
    returning 1
  )
  select count(*)::int into v_status_added from inserted;

  perform public.fn_permission_audit(
    'assessment.exam.data_seeded', v_actor, null, 'exam:' || p_exam_id::text,
    jsonb_build_object(
      'streams_added', v_streams_added,
      'subjects_added', v_subjects_added,
      'status_rows_added', v_status_added
    )
  );

  return jsonb_build_object(
    'streams_added', v_streams_added,
    'subjects_added', v_subjects_added,
    'status_rows_added', v_status_added
  );
end;
$$;

revoke all on function public.assessment_seed_exam_data(uuid) from public;
grant execute on function public.assessment_seed_exam_data(uuid) to authenticated;

-- =============================================================================
-- 3. Readiness framework
-- =============================================================================

create or replace function public.assessment_register_exam_check(
  p_phase         text,
  p_code          text,
  p_label         text,
  p_description   text,
  p_severity      text,
  p_evaluator_rpc text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_phase not in ('close','open') then
    raise exception 'Invalid phase' using errcode = '22023';
  end if;
  if p_severity not in ('blocking','warning') then
    raise exception 'Invalid severity' using errcode = '22023';
  end if;

  insert into public.assessment_exam_readiness_checks
    (phase, code, label, description, severity, evaluator_rpc)
  values
    (p_phase, p_code, p_label, p_description, p_severity, p_evaluator_rpc)
  on conflict (school_id, phase, code) do update set
    label = excluded.label,
    description = excluded.description,
    severity = excluded.severity,
    evaluator_rpc = excluded.evaluator_rpc,
    is_active = true
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.assessment_register_exam_check(text,text,text,text,text,text) from public;
grant execute on function public.assessment_register_exam_check(text,text,text,text,text,text) to service_role;

-- Evaluator RPCs

create or replace function public.assessment_eval_all_classes_assigned(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total int;
  v_missing int;
  v_list jsonb;
begin
  select count(*) into v_total
  from public.exam_streams where exam_id = p_exam_id;

  if v_total = 0 then
    return jsonb_build_object(
      'ok', false,
      'message', 'No classes seeded for this exam',
      'details', null
    );
  end if;

  select count(*), coalesce(jsonb_agg(jsonb_build_object(
    'stream_id', es.stream_id,
    'stream_name', s.name,
    'grade_name', g.name
  ) order by g.sequence, s.name), '[]'::jsonb)
  into v_missing, v_list
  from public.exam_streams es
  join public.academic_streams s on s.id = es.stream_id
  join public.academic_grades g on g.id = s.grade_id
  where es.exam_id = p_exam_id and es.marker_profile_id is null;

  if v_missing = 0 then
    return jsonb_build_object(
      'ok', true,
      'message', format('All %s classes have markers assigned', v_total),
      'details', null
    );
  end if;

  return jsonb_build_object(
    'ok', false,
    'message', format('%s of %s classes without a marker', v_missing, v_total),
    'details', jsonb_build_object('missing', v_list)
  );
end;
$$;

revoke all on function public.assessment_eval_all_classes_assigned(uuid) from public;
grant execute on function public.assessment_eval_all_classes_assigned(uuid) to authenticated;

create or replace function public.assessment_eval_all_subjects_configured(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  select count(*) into v_count
  from public.exam_subjects
  where exam_id = p_exam_id and total_max_marks <= 0;

  if v_count = 0 then
    return jsonb_build_object(
      'ok', true,
      'message', 'All exam subjects configured',
      'details', null
    );
  end if;

  return jsonb_build_object(
    'ok', false,
    'message', format('%s subjects have invalid max marks', v_count),
    'details', null
  );
end;
$$;

revoke all on function public.assessment_eval_all_subjects_configured(uuid) from public;
grant execute on function public.assessment_eval_all_subjects_configured(uuid) to authenticated;

create or replace function public.assessment_eval_all_marks_submitted(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total int;
  v_pending int;
begin
  select count(*) into v_total
  from public.exam_subject_status where exam_id = p_exam_id;

  select count(*) into v_pending
  from public.exam_subject_status
  where exam_id = p_exam_id and status in ('pending','in_progress','returned');

  if v_total = 0 then
    return jsonb_build_object(
      'ok', false,
      'message', 'No subject-status rows exist for this exam',
      'details', null
    );
  end if;

  if v_pending = 0 then
    return jsonb_build_object(
      'ok', true,
      'message', format('All %s subject rows submitted or reviewed', v_total),
      'details', null
    );
  end if;

  return jsonb_build_object(
    'ok', false,
    'message', format('%s of %s subject rows still pending', v_pending, v_total),
    'details', null
  );
end;
$$;

revoke all on function public.assessment_eval_all_marks_submitted(uuid) from public;
grant execute on function public.assessment_eval_all_marks_submitted(uuid) to authenticated;

create or replace function public.assessment_eval_all_marks_reviewed(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total int;
  v_pending int;
begin
  select count(*) into v_total
  from public.exam_subject_status where exam_id = p_exam_id;

  select count(*) into v_pending
  from public.exam_subject_status
  where exam_id = p_exam_id and status = 'submitted';

  if v_total = 0 then
    return jsonb_build_object(
      'ok', false,
      'message', 'No subject-status rows exist for this exam',
      'details', null
    );
  end if;

  if v_pending = 0 then
    return jsonb_build_object(
      'ok', true,
      'message', 'All submitted rows are reviewed',
      'details', null
    );
  end if;

  return jsonb_build_object(
    'ok', false,
    'message', format('%s of %s submissions awaiting review', v_pending, v_total),
    'details', null
  );
end;
$$;

revoke all on function public.assessment_eval_all_marks_reviewed(uuid) from public;
grant execute on function public.assessment_eval_all_marks_reviewed(uuid) to authenticated;

create or replace function public.assessment_eval_no_zero_marks(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  select count(*) into v_count
  from public.marks
  where exam_id = p_exam_id
    and is_active = true
    and raw_marks = 0
    and total_marks = 0;

  if v_count = 0 then
    return jsonb_build_object(
      'ok', true,
      'message', 'No unexplained zero marks',
      'details', null
    );
  end if;

  return jsonb_build_object(
    'ok', false,
    'message', format('%s zero marks — verify these are correct', v_count),
    'details', null
  );
end;
$$;

revoke all on function public.assessment_eval_no_zero_marks(uuid) from public;
grant execute on function public.assessment_eval_no_zero_marks(uuid) to authenticated;

-- Evaluate all checks for a phase

create or replace function public.assessment_evaluate_exam_readiness(
  p_exam_id uuid,
  p_phase   text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_check       record;
  v_result      jsonb;
  v_checks      jsonb := '[]'::jsonb;
  v_all_pass    boolean := true;
begin
  if p_phase not in ('close','open') then
    raise exception 'Unknown phase: %', p_phase using errcode = '22023';
  end if;
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  for v_check in
    select code, label, description, severity, evaluator_rpc
    from public.assessment_exam_readiness_checks
    where phase = p_phase and is_active = true
      and school_id = (select public.ssa_school_id())
    order by severity desc, code
  loop
    begin
      execute format('select %I($1)', v_check.evaluator_rpc)
        into v_result
        using p_exam_id;
    exception when others then
      v_result := jsonb_build_object(
        'ok', false,
        'message', format('Evaluator error: %s', sqlerrm),
        'details', null
      );
    end;

    if v_result is null then
      v_result := jsonb_build_object('ok', false, 'message', 'Evaluator returned null', 'details', null);
    end if;

    if v_check.severity = 'blocking' and (v_result->>'ok')::boolean = false then
      v_all_pass := false;
    end if;

    v_checks := v_checks || jsonb_build_array(jsonb_build_object(
      'code', v_check.code,
      'label', v_check.label,
      'description', v_check.description,
      'severity', v_check.severity,
      'ok', (v_result->>'ok')::boolean,
      'message', v_result->>'message',
      'details', v_result->'details'
    ));
  end loop;

  return jsonb_build_object(
    'exam_id', p_exam_id,
    'phase', p_phase,
    'all_blocking_pass', v_all_pass,
    'checks', v_checks
  );
end;
$$;

revoke all on function public.assessment_evaluate_exam_readiness(uuid, text) from public;
grant execute on function public.assessment_evaluate_exam_readiness(uuid, text) to authenticated;

-- =============================================================================
-- 4. State transition RPC
-- =============================================================================

create or replace function public.assessment_transition_exam(
  p_exam_id     uuid,
  p_to_status   text,
  p_reason      text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor         uuid := auth.uid();
  v_exam          record;
  v_valid         boolean := false;
  v_eval          jsonb;
  v_requires_reason boolean := false;
  v_required_perm text;
  v_seed_result   jsonb;
begin
  if p_to_status not in ('draft','scheduled','entry_open','entry_closed','review_in_progress','published','cancelled') then
    raise exception 'Invalid status: %', p_to_status using errcode = '22023';
  end if;

  select * into v_exam from public.exams where id = p_exam_id;
  if v_exam.id is null then
    raise exception 'Exam not found' using errcode = '02000';
  end if;
  if not v_exam.is_active then
    raise exception 'Exam is inactive; reactivate first' using errcode = '22023';
  end if;
  if v_exam.status = p_to_status then
    raise exception 'Exam is already in status %', p_to_status using errcode = '22023';
  end if;

  -- Transition matrix
  case v_exam.status
    when 'draft' then
      if p_to_status in ('scheduled','cancelled') then v_valid := true; end if;
    when 'scheduled' then
      if p_to_status in ('draft','entry_open','cancelled') then v_valid := true; end if;
    when 'entry_open' then
      if p_to_status in ('entry_closed','cancelled') then v_valid := true; end if;
    when 'entry_closed' then
      if p_to_status in ('entry_open','review_in_progress','cancelled') then v_valid := true; end if;
    when 'review_in_progress' then
      if p_to_status in ('entry_open','entry_closed','published','cancelled') then v_valid := true; end if;
    when 'published' then
      if p_to_status = 'entry_open' then v_valid := true; end if;
    when 'cancelled' then
      if p_to_status = 'draft' then v_valid := true; end if;
  end case;

  if not v_valid then
    raise exception 'Invalid transition: % → %', v_exam.status, p_to_status using errcode = '22023';
  end if;

  -- Determine permission + reason requirements
  if v_exam.status = 'published' and p_to_status = 'entry_open' then
    v_required_perm := 'assessment.exam.reopen_window';
    v_requires_reason := true;
  elsif p_to_status = 'published' then
    v_required_perm := 'assessment.exam.publish';
  elsif v_exam.status = 'review_in_progress' and p_to_status in ('entry_open','entry_closed') then
    v_required_perm := 'assessment.exam.reopen_window';
  elsif p_to_status = 'cancelled' then
    v_required_perm := 'assessment.exam.deactivate';
    v_requires_reason := true;
  else
    v_required_perm := 'assessment.exam.schedule';
  end if;

  if not public.has_permission(v_actor, v_required_perm) then
    raise exception 'Missing permission: %', v_required_perm using errcode = '42501';
  end if;

  if v_requires_reason then
    if p_reason is null or length(trim(p_reason)) < 10 then
      raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
    end if;
  end if;

  -- Readiness gates
  if v_exam.status = 'scheduled' and p_to_status = 'entry_open' then
    v_eval := public.assessment_evaluate_exam_readiness(p_exam_id, 'close');
    if not (v_eval->>'all_blocking_pass')::boolean then
      raise exception 'Close-phase readiness failed: %', v_eval::text using errcode = '22023';
    end if;
  end if;

  if v_exam.status = 'review_in_progress' and p_to_status = 'published' then
    v_eval := public.assessment_evaluate_exam_readiness(p_exam_id, 'open');
    if not (v_eval->>'all_blocking_pass')::boolean then
      raise exception 'Open-phase readiness failed: %', v_eval::text using errcode = '22023';
    end if;
  end if;

  -- Auto-seed on draft → scheduled
  if v_exam.status = 'draft' and p_to_status = 'scheduled' then
    v_seed_result := public.assessment_seed_exam_data(p_exam_id);
  end if;

  update public.exams set status = p_to_status where id = p_exam_id;

  perform public.fn_permission_audit(
    'assessment.exam.status_changed', v_actor, null, 'exam:' || p_exam_id::text,
    jsonb_build_object(
      'from_status', v_exam.status,
      'to_status', p_to_status,
      'reason', p_reason,
      'seed', v_seed_result
    )
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object(
      'kind', 'exam.state_transitioned',
      'exam_id', p_exam_id,
      'from_status', v_exam.status,
      'to_status', p_to_status
    )::text
  );

  return jsonb_build_object(
    'exam_id', p_exam_id,
    'from_status', v_exam.status,
    'to_status', p_to_status,
    'seed', v_seed_result
  );
end;
$$;

revoke all on function public.assessment_transition_exam(uuid, text, text) from public;
grant execute on function public.assessment_transition_exam(uuid, text, text) to authenticated;

-- =============================================================================
-- 5. Exam streams + eligible markers
-- =============================================================================

create or replace function public.assessment_list_exam_streams(p_exam_id uuid)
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
      'id', es.id,
      'stream_id', es.stream_id,
      'stream_name', s.name,
      'grade_id', s.grade_id,
      'grade_name', g.name,
      'grade_sequence', g.sequence,
      'marker_profile_id', es.marker_profile_id,
      'marker_name', marker_ip.full_name,
      'marker_assigned_at', es.marker_assigned_at,
      'is_dual_assigned', es.is_dual_assigned,
      'reviewer_profile_id', es.reviewer_profile_id,
      'reviewer_name', reviewer_ip.full_name,
      'total_subjects',
        (select count(*)::int from public.exam_subject_status
         where exam_id = p_exam_id and stream_id = es.stream_id),
      'submitted_count',
        (select count(*)::int from public.exam_subject_status
         where exam_id = p_exam_id and stream_id = es.stream_id
           and status in ('submitted','reviewed','published')),
      'reviewed_count',
        (select count(*)::int from public.exam_subject_status
         where exam_id = p_exam_id and stream_id = es.stream_id
           and status in ('reviewed','published'))
    ) order by g.sequence, s.name)
    from public.exam_streams es
    join public.academic_streams s on s.id = es.stream_id
    join public.academic_grades g on g.id = s.grade_id
    left join public.identity_profiles marker_ip on marker_ip.id = es.marker_profile_id
    left join public.identity_profiles reviewer_ip on reviewer_ip.id = es.reviewer_profile_id
    where es.exam_id = p_exam_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_exam_streams(uuid) from public;
grant execute on function public.assessment_list_exam_streams(uuid) to authenticated;

create or replace function public.assessment_list_eligible_markers(p_exam_id uuid)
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
      'profile_id', sr.profile_id,
      'staff_record_id', sr.id,
      'full_name', sr.full_name,
      'position', sr.position,
      'department', sr.department,
      'classes_in_this_exam', (
        select count(*)::int from public.exam_streams es2
        where es2.exam_id = p_exam_id and es2.marker_profile_id = sr.profile_id
      ),
      'is_dual_eligible',
        (select count(*)::int from public.exam_streams es3
         where es3.exam_id = p_exam_id and es3.marker_profile_id = sr.profile_id) < 2,
      'role_labels', (
        select coalesce(jsonb_agg(distinct r.name), '[]'::jsonb)
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = sr.profile_id and ur.revoked_at is null
      )
    ) order by sr.full_name)
    from public.staff_records sr
    where sr.is_active = true
      and public.teaching_is_eligible_teacher(sr.profile_id)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_eligible_markers(uuid) from public;
grant execute on function public.assessment_list_eligible_markers(uuid) to authenticated;

create or replace function public.assessment_list_eligible_reviewers()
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
      'profile_id', sr.profile_id,
      'full_name', sr.full_name,
      'position', sr.position,
      'role_labels', (
        select coalesce(jsonb_agg(distinct r.name), '[]'::jsonb)
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = sr.profile_id and ur.revoked_at is null
      )
    ) order by sr.full_name)
    from public.staff_records sr
    where sr.is_active = true
      and exists (
        select 1 from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = sr.profile_id and ur.revoked_at is null
          and r.code in ('super_admin','principal','deputy')
      )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_eligible_reviewers() from public;
grant execute on function public.assessment_list_eligible_reviewers() to authenticated;

-- =============================================================================
-- 6. Assignment RPCs
-- =============================================================================

create or replace function public.assessment_assign_marker(
  p_exam_stream_id  uuid,
  p_marker_profile_id uuid,
  p_allow_dual      boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor         uuid := auth.uid();
  v_exam_stream   record;
  v_exam          record;
  v_current_count int;
  v_old_marker    uuid;
begin
  if not public.has_permission(v_actor, 'assessment.exam.assign_markers') then
    raise exception 'Missing assessment.exam.assign_markers' using errcode = '42501';
  end if;

  select es.*, e.status as exam_status, e.is_active as exam_active, e.id as exam_id
  into v_exam_stream
  from public.exam_streams es
  join public.exams e on e.id = es.exam_id
  where es.id = p_exam_stream_id;

  if v_exam_stream.id is null then
    raise exception 'Exam-stream row not found' using errcode = '02000';
  end if;
  if not v_exam_stream.exam_active then
    raise exception 'Exam is inactive' using errcode = '22023';
  end if;
  if v_exam_stream.exam_status in ('published','cancelled') then
    raise exception 'Cannot assign markers on % exam', v_exam_stream.exam_status using errcode = '22023';
  end if;

  if not public.teaching_is_eligible_teacher(p_marker_profile_id) then
    raise exception 'Marker is not eligible (active staff, teaching role)' using errcode = '22023';
  end if;

  v_old_marker := v_exam_stream.marker_profile_id;

  -- Count existing assignments for this teacher in this exam
  select count(*) into v_current_count
  from public.exam_streams
  where exam_id = v_exam_stream.exam_id
    and marker_profile_id = p_marker_profile_id
    and id <> p_exam_stream_id;

  -- If replacing an existing marker, decrement their count from the picture
  -- (if v_old_marker = p_marker_profile_id, this is a no-op assignment)

  if v_old_marker = p_marker_profile_id then
    -- Re-assignment of self; nothing changes
    return;
  end if;

  if v_current_count = 0 then
    -- First class for this teacher
    update public.exam_streams
    set marker_profile_id = p_marker_profile_id,
        marker_assigned_at = now(),
        marker_assigned_by = v_actor,
        is_dual_assigned = false
    where id = p_exam_stream_id;
  elsif v_current_count = 1 and p_allow_dual then
    -- Second class: dual assignment
    -- Flag the other assignment as dual too
    update public.exam_streams
    set is_dual_assigned = true
    where exam_id = v_exam_stream.exam_id
      and marker_profile_id = p_marker_profile_id;

    update public.exam_streams
    set marker_profile_id = p_marker_profile_id,
        marker_assigned_at = now(),
        marker_assigned_by = v_actor,
        is_dual_assigned = true
    where id = p_exam_stream_id;
  elsif v_current_count = 1 then
    raise exception 'Teacher already has a class. Enable dual assignment to add a second.'
      using errcode = '22023';
  else
    raise exception 'Teacher already has % classes. Maximum is 2 (with dual).', v_current_count
      using errcode = '22023';
  end if;

  perform public.fn_permission_audit(
    'assessment.exam.marker_assigned', v_actor, p_marker_profile_id,
    'exam_stream:' || p_exam_stream_id::text,
    jsonb_build_object('old_marker', v_old_marker, 'allow_dual', p_allow_dual)
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.marker_assigned','exam_stream_id',p_exam_stream_id)::text
  );
end;
$$;

revoke all on function public.assessment_assign_marker(uuid, uuid, boolean) from public;
grant execute on function public.assessment_assign_marker(uuid, uuid, boolean) to authenticated;

create or replace function public.assessment_unassign_marker(p_exam_stream_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_exam_stream record;
  v_old_marker  uuid;
  v_remaining   int;
begin
  if not public.has_permission(v_actor, 'assessment.exam.assign_markers') then
    raise exception 'Missing assessment.exam.assign_markers' using errcode = '42501';
  end if;

  select es.*, e.status as exam_status
  into v_exam_stream
  from public.exam_streams es
  join public.exams e on e.id = es.exam_id
  where es.id = p_exam_stream_id;

  if v_exam_stream.id is null then
    raise exception 'Exam-stream row not found' using errcode = '02000';
  end if;
  if v_exam_stream.exam_status in ('published','cancelled') then
    raise exception 'Cannot unassign markers on % exam', v_exam_stream.exam_status using errcode = '22023';
  end if;

  v_old_marker := v_exam_stream.marker_profile_id;
  if v_old_marker is null then
    return;
  end if;

  update public.exam_streams
  set marker_profile_id = null,
      marker_assigned_at = null,
      marker_assigned_by = null,
      is_dual_assigned = false
  where id = p_exam_stream_id;

  -- If this teacher still has another class in this exam, un-flag dual
  select count(*) into v_remaining
  from public.exam_streams
  where exam_id = v_exam_stream.exam_id and marker_profile_id = v_old_marker;

  if v_remaining = 1 then
    update public.exam_streams
    set is_dual_assigned = false
    where exam_id = v_exam_stream.exam_id
      and marker_profile_id = v_old_marker;
  end if;

  perform public.fn_permission_audit(
    'assessment.exam.marker_unassigned', v_actor, v_old_marker,
    'exam_stream:' || p_exam_stream_id::text, '{}'::jsonb
  );
end;
$$;

revoke all on function public.assessment_unassign_marker(uuid) from public;
grant execute on function public.assessment_unassign_marker(uuid) to authenticated;

create or replace function public.assessment_assign_reviewer(
  p_exam_stream_id      uuid,
  p_reviewer_profile_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_exam_stream record;
begin
  if not public.has_permission(v_actor, 'assessment.exam.assign_reviewers') then
    raise exception 'Missing assessment.exam.assign_reviewers' using errcode = '42501';
  end if;

  select es.*, e.status as exam_status
  into v_exam_stream
  from public.exam_streams es
  join public.exams e on e.id = es.exam_id
  where es.id = p_exam_stream_id;

  if v_exam_stream.id is null then
    raise exception 'Exam-stream row not found' using errcode = '02000';
  end if;
  if v_exam_stream.exam_status in ('published','cancelled') then
    raise exception 'Cannot assign reviewers on % exam', v_exam_stream.exam_status using errcode = '22023';
  end if;

  if p_reviewer_profile_id is not null then
    if not exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = p_reviewer_profile_id and ur.revoked_at is null
        and r.code in ('super_admin','principal','deputy')
    ) then
      raise exception 'Reviewer must be principal or deputy' using errcode = '22023';
    end if;
  end if;

  update public.exam_streams
  set reviewer_profile_id = p_reviewer_profile_id
  where id = p_exam_stream_id;

  perform public.fn_permission_audit(
    'assessment.exam.reviewer_assigned', v_actor, p_reviewer_profile_id,
    'exam_stream:' || p_exam_stream_id::text, '{}'::jsonb
  );
end;
$$;

revoke all on function public.assessment_assign_reviewer(uuid, uuid) from public;
grant execute on function public.assessment_assign_reviewer(uuid, uuid) to authenticated;