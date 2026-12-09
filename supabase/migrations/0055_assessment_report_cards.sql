-- 0033_assessment_report_cards.sql — Domain 4 Part 4.5
-- Owner: Domain 4 freeze contract
-- Depends on: 0001–0032.
--
-- Adds:
--   • Storage bucket read policy for report-cards/ prefix
--   • Auto-render trigger on report_card_instances insert
--   • 7 RPCs (verify, list/gather student results, my_student_id, my_children)

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.report_card_instances') is null then
    raise exception 'Part 4.1 missing: report_card_instances';
  end if;
  if to_regclass('public.exam_snapshots') is null then
    raise exception 'Part 4.1 missing: exam_snapshots';
  end if;
  if to_regclass('storage.buckets') is null then
    raise exception 'Storage not provisioned';
  end if;
end $$;

-- =============================================================================
-- 1. Storage bucket policy for report cards
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'report_cards_read'
  ) then
    create policy report_cards_read on storage.objects
      for select using (
        bucket_id = 'suzzie-springs-documents'
        and name like 'report-cards/%'
        and (select public.has_permission((select auth.uid()), 'assessment.report_card.read'))
      );
  end if;
end $$;

-- =============================================================================
-- 2. Auto-render trigger
-- =============================================================================

create or replace function public.assessment_enqueue_report_card_render()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_publisher uuid;
begin
  select published_by into v_publisher
  from public.exam_versions
  where id = new.version_id;

  perform public.enqueue_job(
    'render_report_card',
    jsonb_build_object(
      'exam_id', new.exam_id,
      'student_id', new.student_id,
      'version_id', new.version_id,
      'report_card_instance_id', new.id
    ),
    coalesce(v_publisher, new.school_id)
  );

  return new;
end;
$$;

drop trigger if exists assessment_report_card_auto_render on public.report_card_instances;
create trigger assessment_report_card_auto_render
  after insert on public.report_card_instances
  for each row execute function public.assessment_enqueue_report_card_render();

-- =============================================================================
-- 3. my_student_id helper (for student role)
-- =============================================================================

create or replace function public.assessment_get_my_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.students where profile_id = auth.uid() limit 1;
$$;

revoke all on function public.assessment_get_my_student_id() from public;
grant execute on function public.assessment_get_my_student_id() to authenticated;

-- =============================================================================
-- 4. my_children helper (for guardian role)
-- =============================================================================

create or replace function public.assessment_get_my_children()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_id', s.id,
    'full_name', s.full_name,
    'admission_number', s.admission_number,
    'photo_url', s.photo_url,
    'grade_name', g.name,
    'stream_name', str.name,
    'status', s.status
  ) order by s.full_name), '[]'::jsonb)
  from public.students s
  join public.student_guardians sg on sg.student_id = s.id
  join public.guardians gd on gd.id = sg.guardian_id
  left join public.academic_streams str on str.id = s.current_stream_id
  left join public.academic_grades g on g.id = str.grade_id
  where gd.profile_id = auth.uid()
    and gd.deleted_at is null
    and s.status in ('active','suspended');
$$;

revoke all on function public.assessment_get_my_children() from public;
grant execute on function public.assessment_get_my_children() to authenticated;

-- =============================================================================
-- 5. List student's published exams
-- =============================================================================

create or replace function public.assessment_list_student_exams(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_scope   jsonb;
  v_allowed boolean := false;
begin
  if not public.has_permission(v_actor, 'assessment.report_card.read') then
    raise exception 'Missing assessment.report_card.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();

  if (v_scope->>'is_admin')::boolean then
    v_allowed := true;
  end if;

  if not v_allowed and exists (
    select 1 from public.students where id = p_student_id and profile_id = v_actor
  ) then
    v_allowed := true;
  end if;

  if not v_allowed and exists (
    select 1 from public.student_guardians sg
    join public.guardians gd on gd.id = sg.guardian_id
    where sg.student_id = p_student_id
      and gd.profile_id = v_actor
      and gd.deleted_at is null
  ) then
    v_allowed := true;
  end if;

  if not v_allowed and exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor and ur.revoked_at is null
      and r.code = 'class_teacher'
      and exists (
        select 1 from public.students s
        join public.academic_streams str on str.id = s.current_stream_id
        where s.id = p_student_id and str.class_teacher_id = v_actor
      )
  ) then
    v_allowed := true;
  end if;

  if not v_allowed then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'exam_id', e.id,
      'exam_name', e.name,
      'exam_type', e.exam_type,
      'term_name', t.name,
      'year_name', y.name,
      'version_id', rci.version_id,
      'version_number', ev.version_number,
      'published_at', ev.published_at,
      'report_card_instance_id', rci.id,
      'verification_code', rci.verification_code,
      'pdf_generated', rci.pdf_generated_at is not null,
      'viewed_at', rci.viewed_at,
      'summary', (
        select jsonb_build_object(
          'mean_grade', sd->>'mean_grade',
          'total_marks', sd->>'total_marks',
          'total_points', sd->>'total_points',
          'stream_position', sd->>'stream_position',
          'stream_size', sd->>'stream_size',
          'grade_position', sd->>'grade_position',
          'grade_size', sd->>'grade_size',
          'avg_pct', sd->>'avg_pct'
        )
        from public.exam_snapshots es,
             jsonb_array_elements(es.payload->'students') sd
        where es.exam_id = e.id
          and es.stream_id = rci.stream_id
          and es.version_id = rci.version_id
          and (sd->>'student_id')::uuid = p_student_id
        limit 1
      )
    ) order by ev.published_at desc)
    from public.report_card_instances rci
    join public.exams e on e.id = rci.exam_id
    join public.exam_versions ev on ev.id = rci.version_id
    join public.academic_terms t on t.id = e.term_id
    join public.academic_years y on y.id = e.year_id
    where rci.student_id = p_student_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_student_exams(uuid) from public;
grant execute on function public.assessment_list_student_exams(uuid) to authenticated;

-- =============================================================================
-- 6. Get full student exam results (from snapshot)
-- =============================================================================

create or replace function public.assessment_get_student_exam_results(
  p_student_id uuid,
  p_exam_id    uuid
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
  v_allowed     boolean := false;
  v_instance    record;
  v_exam        record;
  v_payload     jsonb;
  v_student_data jsonb;
  v_stream_meta jsonb;
  v_class_stats jsonb;
  v_grade_dist  jsonb;
  v_version     record;
begin
  if not public.has_permission(v_actor, 'assessment.report_card.read') then
    raise exception 'Missing assessment.report_card.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();

  if (v_scope->>'is_admin')::boolean then v_allowed := true; end if;
  if not v_allowed and exists (
    select 1 from public.students where id = p_student_id and profile_id = v_actor
  ) then v_allowed := true; end if;
  if not v_allowed and exists (
    select 1 from public.student_guardians sg
    join public.guardians gd on gd.id = sg.guardian_id
    where sg.student_id = p_student_id and gd.profile_id = v_actor and gd.deleted_at is null
  ) then v_allowed := true; end if;
  if not v_allowed and exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor and ur.revoked_at is null and r.code = 'class_teacher'
      and exists (
        select 1 from public.students s
        join public.academic_streams str on str.id = s.current_stream_id
        where s.id = p_student_id and str.class_teacher_id = v_actor
      )
  ) then v_allowed := true; end if;

  if not v_allowed then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  -- Latest published version for this student in this exam
  select rci.* into v_instance
  from public.report_card_instances rci
  join public.exam_versions ev on ev.id = rci.version_id
  where rci.exam_id = p_exam_id and rci.student_id = p_student_id
  order by ev.version_number desc
  limit 1;

  if v_instance.id is null then
    raise exception 'No published report card for this student and exam' using errcode = '02000';
  end if;

  select e.*, t.name as term_name, y.name as year_name
  into v_exam
  from public.exams e
  join public.academic_terms t on t.id = e.term_id
  join public.academic_years y on y.id = e.year_id
  where e.id = p_exam_id;

  select * into v_version from public.exam_versions where id = v_instance.version_id;

  select es.payload, jsonb_build_object(
    'stream_id', str.id,
    'stream_name', str.name,
    'grade_name', gr.name
  ) into v_payload, v_stream_meta
  from public.exam_snapshots es
  join public.academic_streams str on str.id = es.stream_id
  join public.academic_grades gr on gr.id = str.grade_id
  where es.exam_id = p_exam_id
    and es.stream_id = v_instance.stream_id
    and es.version_id = v_instance.version_id
  limit 1;

  if v_payload is null then
    raise exception 'Snapshot not found' using errcode = '02000';
  end if;

  select sd into v_student_data
  from jsonb_array_elements(v_payload->'students') sd
  where (sd->>'student_id')::uuid = p_student_id
  limit 1;

  if v_student_data is null then
    raise exception 'Student not in snapshot' using errcode = '02000';
  end if;

  v_class_stats := v_payload->'class_stats';
  v_grade_dist := v_payload->'grade_distribution';

  -- Mark viewed
  if v_actor = (select profile_id from public.students where id = p_student_id)
     or exists (
       select 1 from public.student_guardians sg
       join public.guardians gd on gd.id = sg.guardian_id
       where sg.student_id = p_student_id and gd.profile_id = v_actor and gd.deleted_at is null
     ) then
    update public.report_card_instances
    set viewed_at = coalesce(viewed_at, now())
    where id = v_instance.id;
  end if;

  return jsonb_build_object(
    'exam', jsonb_build_object(
      'id', v_exam.id,
      'name', v_exam.name,
      'exam_type', v_exam.exam_type,
      'term_name', v_exam.term_name,
      'year_name', v_exam.year_name,
      'published_at', v_version.published_at,
      'version_number', v_version.version_number
    ),
    'stream', v_stream_meta,
    'student', v_student_data,
    'class_stats', v_class_stats,
    'grade_distribution', v_grade_dist,
    'report_card', jsonb_build_object(
      'id', v_instance.id,
      'verification_code', v_instance.verification_code,
      'verification_url', v_instance.verification_url,
      'pdf_generated', v_instance.pdf_generated_at is not null,
      'pdf_storage_path', v_instance.pdf_storage_path,
      'pdf_size_bytes', v_instance.pdf_size_bytes,
      'pdf_generated_at', v_instance.pdf_generated_at
    )
  );
end;
$$;

revoke all on function public.assessment_get_student_exam_results(uuid, uuid) from public;
grant execute on function public.assessment_get_student_exam_results(uuid, uuid) to authenticated;

-- =============================================================================
-- 7. Public verify RPC
-- =============================================================================

create or replace function public.assessment_verify_report_card(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_instance    record;
  v_exam        record;
  v_student     record;
  v_stream      record;
  v_version     record;
  v_student_data jsonb;
begin
  if p_code is null or length(trim(p_code)) < 4 then
    return jsonb_build_object('valid', false, 'message', 'Invalid code');
  end if;

  select * into v_instance
  from public.report_card_instances
  where upper(verification_code) = upper(trim(p_code));

  if v_instance.id is null then
    return jsonb_build_object('valid', false, 'message', 'Code not found');
  end if;

  if v_instance.pdf_generated_at is null then
    return jsonb_build_object('valid', false, 'message', 'Report card not yet generated');
  end if;

  select e.*, t.name as term_name, y.name as year_name
  into v_exam
  from public.exams e
  join public.academic_terms t on t.id = e.term_id
  join public.academic_years y on y.id = e.year_id
  where e.id = v_instance.exam_id;

  select s.*, ip.full_name as profile_full_name
  into v_student
  from public.students s
  left join public.identity_profiles ip on ip.id = s.profile_id
  where s.id = v_instance.student_id;

  select str.*, gr.name as grade_name
  into v_stream
  from public.academic_streams str
  join public.academic_grades gr on gr.id = str.grade_id
  where str.id = v_instance.stream_id;

  select * into v_version from public.exam_versions where id = v_instance.version_id;

  select sd into v_student_data
  from public.exam_snapshots es,
       jsonb_array_elements(es.payload->'students') sd
  where es.exam_id = v_instance.exam_id
    and es.stream_id = v_instance.stream_id
    and es.version_id = v_instance.version_id
    and (sd->>'student_id')::uuid = v_instance.student_id
  limit 1;

  return jsonb_build_object(
    'valid', true,
    'student_name', v_student.full_name,
    'admission_number', v_student.admission_number,
    'grade_name', v_stream.grade_name,
    'stream_name', v_stream.name,
    'exam_name', v_exam.name,
    'exam_type', v_exam.exam_type,
    'term_name', v_exam.term_name,
    'year_name', v_exam.year_name,
    'published_at', v_version.published_at,
    'version_number', v_version.version_number,
    'summary', case when v_student_data is not null then jsonb_build_object(
      'mean_grade', v_student_data->>'mean_grade',
      'total_marks', v_student_data->>'total_marks',
      'stream_position', v_student_data->>'stream_position',
      'stream_size', v_student_data->>'stream_size'
    ) else null end
  );
end;
$$;

revoke all on function public.assessment_verify_report_card(text) from public;
grant execute on function public.assessment_verify_report_card(text) to anon, authenticated;

-- =============================================================================
-- 8. Report card URL RPC
-- =============================================================================

create or replace function public.assessment_get_report_card_url(p_instance_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_scope    jsonb;
  v_allowed  boolean := false;
  v_instance record;
begin
  if v_actor is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if not public.has_permission(v_actor, 'assessment.report_card.read') then
    raise exception 'Missing assessment.report_card.read' using errcode = '42501';
  end if;

  select * into v_instance from public.report_card_instances where id = p_instance_id;
  if v_instance.id is null then
    raise exception 'Report card not found' using errcode = '02000';
  end if;

  v_scope := public.identity_get_my_scope();
  if (v_scope->>'is_admin')::boolean then v_allowed := true; end if;
  if not v_allowed and exists (
    select 1 from public.students where id = v_instance.student_id and profile_id = v_actor
  ) then v_allowed := true; end if;
  if not v_allowed and exists (
    select 1 from public.student_guardians sg
    join public.guardians gd on gd.id = sg.guardian_id
    where sg.student_id = v_instance.student_id
      and gd.profile_id = v_actor and gd.deleted_at is null
  ) then v_allowed := true; end if;
  if not v_allowed and exists (
    select 1 from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_actor and ur.revoked_at is null and r.code = 'class_teacher'
      and exists (
        select 1 from public.students s
        join public.academic_streams str on str.id = s.current_stream_id
        where s.id = v_instance.student_id and str.class_teacher_id = v_actor
      )
  ) then v_allowed := true; end if;

  if not v_allowed then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  if v_instance.pdf_storage_path is null then
    return jsonb_build_object('ready', false, 'message', 'PDF generating');
  end if;

  return jsonb_build_object(
    'ready', true,
    'storage_path', v_instance.pdf_storage_path,
    'bucket', 'suzzie-springs-documents',
    'size_bytes', v_instance.pdf_size_bytes,
    'generated_at', v_instance.pdf_generated_at
  );
end;
$$;

revoke all on function public.assessment_get_report_card_url(uuid) from public;
grant execute on function public.assessment_get_report_card_url(uuid) to authenticated;