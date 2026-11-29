-- 0018_imports_wiring.sql — Domain 2 Part 2.4: Student import wiring
-- Adds file tracking to import_batches, allows 'running' status,
-- creates the imports storage bucket, RLS, and a per-row import RPC
-- that composes student creation + stream assignment + guardian
-- resolution into one transaction per row.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.import_batches') is null then
    raise exception 'Foundation missing: public.import_batches';
  end if;
  if to_regclass('public.students') is null then
    raise exception 'Part 2.1 missing: public.students';
  end if;
  if not exists (select 1 from public.permissions where code = 'foundation.import.execute') then
    raise exception 'Foundation missing: foundation.import.execute permission';
  end if;
end $$;

-- =============================================================================
-- 1. Extend import_batches
-- =============================================================================

alter table public.import_batches
  add column if not exists file_path text;
alter table public.import_batches
  add column if not exists file_bytes int;

-- Allow 'running' status alongside existing ones.
alter table public.import_batches
  drop constraint if exists import_batches_status_check;

alter table public.import_batches
  add constraint import_batches_status_check
  check (status in ('pending','running','validated','committed','failed','discarded'));

-- =============================================================================
-- 2. Storage bucket
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('suzzie-springs-imports', 'suzzie-springs-imports', false)
on conflict (id) do nothing;

do $$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'imports_read'
  ) then
    create policy imports_read on storage.objects for select using (
      bucket_id = 'suzzie-springs-imports'
      and (select public.has_permission((select auth.uid()), 'foundation.import.execute'))
    );
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'imports_write'
  ) then
    create policy imports_write on storage.objects for insert with check (
      bucket_id = 'suzzie-springs-imports'
      and (select public.has_permission((select auth.uid()), 'foundation.import.execute'))
    );
  end if;
end $$;

-- =============================================================================
-- 3. import_batches RLS (idempotent — foundation likely already has a policy)
-- =============================================================================

alter table public.import_batches enable row level security;

do $$ begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'import_batches'
      and policyname in ('import_batches_read_own', 'import_batches_read')
  ) then
    create policy import_batches_read_own on public.import_batches
      for select using (
        user_id = (select auth.uid())
        or (select public.has_permission((select auth.uid()), 'foundation.import.execute'))
      );
  end if;
end $$;

-- =============================================================================
-- 4. Per-row import RPC
-- =============================================================================

create or replace function public.people_import_student_row(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor            uuid := auth.uid();
  v_first            text := trim(coalesce(p_payload->>'first_name',''));
  v_last             text := trim(coalesce(p_payload->>'last_name',''));
  v_other            text := nullif(trim(coalesce(p_payload->>'other_names','')), '');
  v_dob              date := nullif(p_payload->>'date_of_birth','')::date;
  v_gender           text := lower(coalesce(p_payload->>'gender',''));
  v_admission        text := nullif(trim(coalesce(p_payload->>'admission_number','')), '');
  v_stream_name      text := nullif(trim(coalesce(p_payload->>'stream_name','')), '');
  v_grade_name       text := nullif(trim(coalesce(p_payload->>'grade_name','')), '');
  v_guardian_name    text := nullif(trim(coalesce(p_payload->>'guardian_full_name','')), '');
  v_guardian_phone   text := nullif(trim(coalesce(p_payload->>'guardian_primary_phone','')), '');
  v_guardian_rel     text := lower(nullif(trim(coalesce(p_payload->>'guardian_relationship','')), ''));
  v_status           text := coalesce(p_payload->>'status', 'active');
  v_enrolled_on      date := coalesce(nullif(p_payload->>'enrolled_on','')::date, current_date);
  v_medical_notes    text := nullif(p_payload->>'medical_notes','');
  v_medical_alert    boolean := coalesce(nullif(lower(p_payload->>'medical_alert'),'')::boolean, false);

  v_student_id       uuid;
  v_stream_id        uuid;
  v_stream_count     int;
  v_guardian_id      uuid;
begin
  if not public.has_permission(v_actor, 'people.student.import') then
    raise exception 'Missing people.student.import' using errcode = '42501';
  end if;
  if not public.has_permission(v_actor, 'people.student.create') then
    raise exception 'Missing people.student.create' using errcode = '42501';
  end if;

  if (v_guardian_name is null) <> (v_guardian_phone is null) then
    raise exception 'guardian_full_name and guardian_primary_phone must both be present or both be absent'
      using errcode = '22023';
  end if;
  if v_guardian_name is not null then
    if not public.has_permission(v_actor, 'people.guardian.create') then
      raise exception 'Missing people.guardian.create (required for guardian columns)' using errcode = '42501';
    end if;
    if not public.has_permission(v_actor, 'people.guardian.link') then
      raise exception 'Missing people.guardian.link (required for guardian columns)' using errcode = '42501';
    end if;
    if v_guardian_rel is not null and v_guardian_rel not in ('father','mother','guardian','sponsor','sibling','other') then
      raise exception 'invalid guardian_relationship: %', v_guardian_rel using errcode = '22023';
    end if;
    if v_guardian_rel is null then
      v_guardian_rel := 'guardian';
    end if;
  end if;

  if v_first = '' then raise exception 'first_name is required' using errcode = '22023'; end if;
  if v_last = '' then raise exception 'last_name is required' using errcode = '22023'; end if;
  if v_dob is null then raise exception 'date_of_birth is required' using errcode = '22023'; end if;
  if v_gender not in ('female','male','other','unspecified') then
    raise exception 'invalid gender: %', v_gender using errcode = '22023';
  end if;
  if v_status not in ('active','suspended','graduated','transferred','withdrawn','expelled') then
    raise exception 'invalid status: %', v_status using errcode = '22023';
  end if;

  -- Admission number
  if v_admission is null then
    v_admission := public.people_alloc_admission_number();
  else
    if exists (
      select 1 from public.students
      where school_id = (select public.ssa_school_id())
        and admission_number = v_admission
    ) then
      raise exception 'admission_number already exists: %', v_admission using errcode = '23505';
    end if;
  end if;

  -- Stream resolution (only in current year)
  if v_stream_name is not null then
    select count(*) into v_stream_count
    from public.academic_streams s
    join public.academic_years y on y.id = s.year_id
    join public.academic_grades g on g.id = s.grade_id
    where s.name = v_stream_name
      and y.is_current = true
      and s.is_active = true
      and (v_grade_name is null or g.name = v_grade_name);

    if v_stream_count = 0 then
      raise exception 'stream not found: % (grade %)',
        v_stream_name, coalesce(v_grade_name, 'any') using errcode = '02000';
    end if;
    if v_stream_count > 1 then
      raise exception 'stream name is ambiguous across grades in the current year: %', v_stream_name
        using errcode = '22023';
    end if;

    select s.id into v_stream_id
    from public.academic_streams s
    join public.academic_years y on y.id = s.year_id
    join public.academic_grades g on g.id = s.grade_id
    where s.name = v_stream_name
      and y.is_current = true
      and s.is_active = true
      and (v_grade_name is null or g.name = v_grade_name)
    limit 1;
  end if;

  insert into public.students (
    admission_number, first_name, last_name, other_names, date_of_birth, gender,
    nationality, religion, phone, email,
    address_line, address_city, address_county, postal_code,
    status, enrolled_on, medical_notes, medical_alert, previous_school
  ) values (
    v_admission, v_first, v_last, v_other, v_dob, v_gender,
    nullif(p_payload->>'nationality',''),
    nullif(p_payload->>'religion',''),
    nullif(p_payload->>'phone',''),
    nullif(p_payload->>'email',''),
    nullif(p_payload->>'address_line',''),
    nullif(p_payload->>'address_city',''),
    nullif(p_payload->>'address_county',''),
    nullif(p_payload->>'postal_code',''),
    v_status, v_enrolled_on, v_medical_notes, v_medical_alert,
    nullif(p_payload->>'previous_school','')
  )
  returning id into v_student_id;

  if v_stream_id is not null then
    insert into public.student_stream_history
      (student_id, stream_id, started_on, changed_by, reason)
    values (v_student_id, v_stream_id, v_enrolled_on, v_actor, 'Bulk import');

    update public.students set current_stream_id = v_stream_id where id = v_student_id;
  end if;

  if v_guardian_name is not null then
    select id into v_guardian_id
    from public.guardians
    where school_id = (select public.ssa_school_id())
      and lower(full_name) = lower(v_guardian_name)
      and primary_phone = v_guardian_phone
      and deleted_at is null
    limit 1;

    if v_guardian_id is null then
      v_guardian_id := public.people_create_guardian(jsonb_build_object(
        'full_name', v_guardian_name,
        'primary_phone', v_guardian_phone,
        'relationship_default', v_guardian_rel,
        'email', nullif(p_payload->>'guardian_email','')
      ));
    end if;

    perform public.people_link_guardian(
      v_student_id, v_guardian_id, v_guardian_rel,
      true, true, true, true, null
    );
  end if;

  perform public.fn_permission_audit(
    'people.student.imported', v_actor, null, 'student:' || v_student_id::text,
    jsonb_build_object('admission_number', v_admission, 'stream_id', v_stream_id)
  );

  perform pg_notify(
    'people_student_events',
    jsonb_build_object('kind','student.imported','student_id',v_student_id)::text
  );

  return v_student_id;
end;
$$;

revoke all on function public.people_import_student_row(jsonb) from public;
grant execute on function public.people_import_student_row(jsonb) to authenticated;