-- 0015_people_students.sql — Domain 2 Part 2.1: Students core
-- Owner: Domain 2 freeze contract
-- Depends on: 0001–0014.
--
-- Delivers:
--   • public.people_settings (singleton, admission format config)
--   • public.students (with generated full_name; first/last/other parts)
--   • public.student_stream_history (authoritative stream history)
--   • Storage bucket suzzie-springs-photos + RLS
--   • 5 new permissions in public.permissions + role-bundle grants
--   • FK: academic_promotion_log.student_id → students.id (D-01/D-39)
--   • 12 RPCs (all security definer, guarded, audited)
--   • pg_notify channel: people_student_events
--
-- Students.current_stream_id is a denormalized FK to academic_streams,
-- maintained exclusively by the RPCs below. If any future code writes
-- student_stream_history directly, it MUST also update
-- students.current_stream_id in the same transaction.

-- =============================================================================
-- 0. Foundation assumptions
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'has_permission') then
    raise exception 'Foundation missing: public.has_permission()';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'fn_permission_audit') then
    raise exception 'Foundation missing: public.fn_permission_audit()';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ssa_school_id') then
    raise exception 'Foundation missing: public.ssa_school_id()';
  end if;
  if to_regclass('public.academic_streams') is null then
    raise exception 'Domain 1 missing: academic_streams';
  end if;
  if to_regclass('public.academic_promotion_log') is null then
    raise exception 'Domain 1 missing: academic_promotion_log';
  end if;
end $$;

-- =============================================================================
-- 1. New permissions + role bundle grants
-- =============================================================================

insert into public.permissions (code, domain, scope_kind, description) values
  ('people.student.medical.read',   'people', 'global', 'Read student medical notes'),
  ('people.student.medical.update', 'people', 'global', 'Update student medical notes'),
  ('people.guardian.create',        'people', 'global', 'Create a guardian record'),
  ('people.guardian.update',        'people', 'global', 'Update a guardian record'),
  ('people.staff.deactivate',       'people', 'global', 'Deactivate a staff record')
on conflict (code) do nothing;

-- super_admin bypasses everything; no explicit grant needed.

-- principal: all 5 new permissions
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'principal'
  and p.code in (
    'people.student.medical.read','people.student.medical.update',
    'people.guardian.create','people.guardian.update','people.staff.deactivate'
  )
on conflict do nothing;

-- deputy: medical read, guardian create/update
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'deputy'
  and p.code in (
    'people.student.medical.read',
    'people.guardian.create','people.guardian.update'
  )
on conflict do nothing;

-- class_teacher + staff: medical read (alert visibility)
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code in ('class_teacher','staff')
  and p.code = 'people.student.medical.read'
on conflict do nothing;

-- bursar: guardian create/update
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'bursar'
  and p.code in ('people.guardian.create','people.guardian.update')
on conflict do nothing;

-- =============================================================================
-- 2. Tables
-- =============================================================================

create table if not exists public.people_settings (
  id                      smallint primary key default 1 check (id = 1),
  school_id               uuid not null default public.ssa_school_id(),
  admission_prefix        text not null default 'SSA-STD',
  admission_format        text not null default '{prefix}-{year}-{seq:05}',
  admission_next_sequence int not null default 1 check (admission_next_sequence > 0),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create trigger people_settings_touch
  before update on public.people_settings
  for each row execute function public.fn_touch_updated_at();

insert into public.people_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.students (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null default public.ssa_school_id(),
  admission_number  text not null,
  profile_id        uuid references auth.users(id) on delete set null,
  first_name        text not null,
  last_name         text not null,
  other_names       text,
  full_name         text generated always as
                      (trim(concat_ws(' ', first_name, other_names, last_name))) stored,
  date_of_birth     date not null,
  gender            text not null
                    check (gender in ('female','male','other','unspecified')),
  nationality       text,
  religion          text,
  photo_url         text,
  phone             text,
  email             text,
  address_line      text,
  address_city      text,
  address_county    text,
  postal_code       text,
  status            text not null default 'active'
                    check (status in (
                      'active','suspended','graduated','transferred','withdrawn','expelled'
                    )),
  current_stream_id uuid references public.academic_streams(id) on delete set null,
  enrolled_on       date not null default current_date,
  exited_on         date,
  exit_reason       text,
  medical_notes     text,
  medical_alert     boolean not null default false,
  previous_school   text,
  transfer_certificate_url text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint students_dates_check check (exited_on is null or exited_on >= enrolled_on)
);

create unique index if not exists students_admission_uniq
  on public.students (school_id, admission_number);
create unique index if not exists students_profile_uniq
  on public.students (profile_id) where profile_id is not null;
create index if not exists students_stream_idx
  on public.students (current_stream_id) where current_stream_id is not null;
create index if not exists students_status_idx
  on public.students (school_id, status);
create index if not exists students_name_search_idx
  on public.students (school_id, lower(full_name));
create index if not exists students_admission_search_idx
  on public.students (school_id, lower(admission_number));

create trigger students_touch
  before update on public.students
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.student_stream_history (
  id                 uuid primary key default gen_random_uuid(),
  school_id          uuid not null default public.ssa_school_id(),
  student_id         uuid not null references public.students(id) on delete cascade,
  stream_id          uuid not null references public.academic_streams(id) on delete restrict,
  started_on         date not null,
  ended_on           date,
  moved_to_stream_id uuid references public.academic_streams(id) on delete set null,
  reason             text,
  changed_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  constraint ssh_dates_check check (ended_on is null or ended_on >= started_on)
);

-- A student is in exactly one stream at a time.
create unique index if not exists ssh_current_uniq
  on public.student_stream_history (student_id) where ended_on is null;
create index if not exists ssh_student_idx
  on public.student_stream_history (student_id, started_on desc);
create index if not exists ssh_stream_idx
  on public.student_stream_history (stream_id, started_on desc);

-- =============================================================================
-- 3. FK to academic_promotion_log (D-01 / D-39)
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'academic_promotion_log_student_fk'
  ) then
    alter table public.academic_promotion_log
      add constraint academic_promotion_log_student_fk
      foreign key (student_id) references public.students(id) on delete cascade;
  end if;
end $$;

-- =============================================================================
-- 4. RLS
-- =============================================================================

alter table public.people_settings enable row level security;
create policy people_settings_read on public.people_settings
  for select using (
    (select public.has_permission((select auth.uid()), 'people.student.read'))
  );

alter table public.students enable row level security;
create policy students_read on public.students
  for select using (
    (select public.has_permission((select auth.uid()), 'people.student.read'))
    or profile_id = (select auth.uid())
  );

alter table public.student_stream_history enable row level security;
create policy ssh_read on public.student_stream_history
  for select using (
    (select public.has_permission((select auth.uid()), 'people.student.read'))
    or exists (
      select 1 from public.students s
      where s.id = student_id and s.profile_id = (select auth.uid())
    )
  );

-- =============================================================================
-- 5. Storage bucket for photos
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('suzzie-springs-photos', 'suzzie-springs-photos', false)
on conflict (id) do nothing;

do $$ begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'photos_read') then
    create policy photos_read on storage.objects
      for select using (
        bucket_id = 'suzzie-springs-photos'
        and (
          (select public.has_permission((select auth.uid()), 'people.student.read'))
          or (select public.has_permission((select auth.uid()), 'people.staff.read'))
        )
      );
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'photos_write') then
    create policy photos_write on storage.objects
      for insert with check (
        bucket_id = 'suzzie-springs-photos'
        and (
          (select public.has_permission((select auth.uid()), 'people.student.update'))
          or (select public.has_permission((select auth.uid()), 'people.staff.update'))
        )
      );
  end if;
  if not exists (select 1 from pg_policies
                 where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'photos_delete') then
    create policy photos_delete on storage.objects
      for delete using (
        bucket_id = 'suzzie-springs-photos'
        and (
          (select public.has_permission((select auth.uid()), 'people.student.update'))
          or (select public.has_permission((select auth.uid()), 'people.staff.update'))
        )
      );
  end if;
end $$;

-- =============================================================================
-- 6. Helpers
-- =============================================================================

-- 6.1 Internal: atomically allocate the next admission number from
--     people_settings. Format tokens: {prefix}, {year}, {seq:0N}.
create or replace function public.people_alloc_admission_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix  text;
  v_format  text;
  v_seq     int;
  v_year    text := to_char(current_date, 'YYYY');
  v_result  text;
  v_padding int;
  v_match   text[];
begin
  update public.people_settings
  set admission_next_sequence = admission_next_sequence + 1
  where id = 1
  returning admission_prefix, admission_format, admission_next_sequence - 1
  into v_prefix, v_format, v_seq;

  v_result := replace(v_format, '{prefix}', v_prefix);
  v_result := replace(v_result, '{year}', v_year);

  -- parse {seq:0N}
  v_match := regexp_match(v_result, '\{seq:0?(\d+)\}');
  if v_match is not null then
    v_padding := v_match[1]::int;
    v_result := regexp_replace(v_result, '\{seq:0?\d+\}', lpad(v_seq::text, v_padding, '0'));
  else
    v_result := replace(v_result, '{seq}', v_seq::text);
  end if;

  return v_result;
end;
$$;

revoke all on function public.people_alloc_admission_number() from public;

-- 6.2 Internal: age in whole years.
create or replace function public.people_age(p_dob date)
returns int
language sql
stable
as $$
  select extract(year from age(current_date, p_dob))::int;
$$;

-- =============================================================================
-- 7. Students RPCs
-- =============================================================================

create or replace function public.people_next_admission_number()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_prefix text;
  v_format text;
  v_seq int;
  v_result text;
  v_match text[];
  v_padding int;
begin
  if not public.has_permission(auth.uid(), 'people.student.create') then
    raise exception 'Missing people.student.create' using errcode = '42501';
  end if;

  select admission_prefix, admission_format, admission_next_sequence
  into v_prefix, v_format, v_seq
  from public.people_settings where id = 1;

  v_result := replace(v_format, '{prefix}', v_prefix);
  v_result := replace(v_result, '{year}', to_char(current_date, 'YYYY'));

  v_match := regexp_match(v_result, '\{seq:0?(\d+)\}');
  if v_match is not null then
    v_padding := v_match[1]::int;
    v_result := regexp_replace(v_result, '\{seq:0?\d+\}', lpad(v_seq::text, v_padding, '0'));
  else
    v_result := replace(v_result, '{seq}', v_seq::text);
  end if;

  return v_result;
end;
$$;

revoke all on function public.people_next_admission_number() from public;
grant execute on function public.people_next_admission_number() to authenticated;

create or replace function public.people_get_student_current_stream(p_student_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', s.id,
    'name', s.name,
    'grade_id', s.grade_id,
    'grade_name', g.name,
    'year_id', s.year_id,
    'year_name', y.name
  )
  from public.students st
  join public.academic_streams s on s.id = st.current_stream_id
  join public.academic_grades g on g.id = s.grade_id
  join public.academic_years y on y.id = s.year_id
  where st.id = p_student_id
    and (select public.has_permission((select auth.uid()), 'people.student.read'));
$$;

revoke all on function public.people_get_student_current_stream(uuid) from public;
grant execute on function public.people_get_student_current_stream(uuid) to authenticated;

create or replace function public.people_list_students(
  p_search     text,
  p_stream_id  uuid,
  p_grade_id   uuid,
  p_status     text,
  p_include_exited boolean default false,
  p_limit      int default 50,
  p_offset     int default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_total  int;
  v_items  jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  with base as (
    select
      st.id,
      st.admission_number,
      st.full_name,
      st.first_name,
      st.last_name,
      st.date_of_birth,
      public.people_age(st.date_of_birth) as age,
      st.gender,
      st.photo_url,
      st.status,
      st.enrolled_on,
      st.exited_on,
      st.exit_reason,
      st.medical_alert,
      st.current_stream_id,
      str.name as stream_name,
      gr.name  as grade_name,
      st.created_at
    from public.students st
    left join public.academic_streams str on str.id = st.current_stream_id
    left join public.academic_grades gr  on gr.id  = str.grade_id
    where
      (p_search is null or p_search = ''
        or st.full_name ilike '%' || p_search || '%'
        or st.admission_number ilike '%' || p_search || '%')
      and (p_stream_id is null or st.current_stream_id = p_stream_id)
      and (p_grade_id  is null or str.grade_id = p_grade_id)
      and (p_status    is null or p_status = '' or st.status = p_status)
      and (p_include_exited = true
        or st.status in ('active','suspended'))
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.full_name), '[]'::jsonb)
  into v_total, v_items
  from base b;

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_items)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.people_list_students(text, uuid, uuid, text, boolean, int, int) from public;
grant execute on function public.people_list_students(text, uuid, uuid, text, boolean, int, int) to authenticated;

create or replace function public.people_list_alumni(
  p_search     text default null,
  p_exit_year  int  default null,
  p_limit      int  default 50,
  p_offset     int  default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_total int;
  v_items jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  with base as (
    select
      st.id, st.admission_number, st.full_name, st.photo_url, st.status,
      st.enrolled_on, st.exited_on, st.exit_reason,
      str.name as last_stream_name,
      gr.name  as last_grade_name
    from public.students st
    left join public.academic_streams str on str.id = st.current_stream_id
    left join public.academic_grades gr  on gr.id  = str.grade_id
    where st.status in ('graduated','transferred','withdrawn','expelled')
      and (p_search is null or p_search = ''
        or st.full_name ilike '%' || p_search || '%'
        or st.admission_number ilike '%' || p_search || '%')
      and (p_exit_year is null or extract(year from st.exited_on)::int = p_exit_year)
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.exited_on desc nulls last), '[]'::jsonb)
  into v_total, v_items
  from base b;

  return jsonb_build_object(
    'total', v_total,
    'limit', p_limit,
    'offset', p_offset,
    'items', (
      select coalesce(jsonb_agg(elem order by ord), '[]'::jsonb)
      from (
        select value as elem, row_number() over () as ord
        from jsonb_array_elements(v_items)
        offset greatest(p_offset, 0)
        limit greatest(p_limit, 1)
      ) s
    )
  );
end;
$$;

revoke all on function public.people_list_alumni(text, int, int, int) from public;
grant execute on function public.people_list_alumni(text, int, int, int) to authenticated;

create or replace function public.people_get_student(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor        uuid := auth.uid();
  v_can_medical  boolean;
  v_out          jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  v_can_medical := public.has_permission(v_actor, 'people.student.medical.read');

  select jsonb_build_object(
    'id', st.id,
    'admission_number', st.admission_number,
    'first_name', st.first_name,
    'last_name', st.last_name,
    'other_names', st.other_names,
    'full_name', st.full_name,
    'date_of_birth', st.date_of_birth,
    'age', public.people_age(st.date_of_birth),
    'gender', st.gender,
    'nationality', st.nationality,
    'religion', st.religion,
    'photo_url', st.photo_url,
    'phone', st.phone,
    'email', st.email,
    'address', jsonb_build_object(
      'line', st.address_line,
      'city', st.address_city,
      'county', st.address_county,
      'postal_code', st.postal_code
    ),
    'status', st.status,
    'enrolled_on', st.enrolled_on,
    'exited_on', st.exited_on,
    'exit_reason', st.exit_reason,
    'medical_alert', st.medical_alert,
    'medical_notes', case when v_can_medical then st.medical_notes else null end,
    'medical_notes_visible', v_can_medical,
    'previous_school', st.previous_school,
    'transfer_certificate_url', st.transfer_certificate_url,
    'current_stream', case
      when str.id is null then null
      else jsonb_build_object(
        'id', str.id, 'name', str.name,
        'grade_id', str.grade_id, 'grade_name', gr.name,
        'year_id', str.year_id, 'year_name', yr.name
      )
    end,
    'created_at', st.created_at,
    'updated_at', st.updated_at
  )
  into v_out
  from public.students st
  left join public.academic_streams str on str.id = st.current_stream_id
  left join public.academic_grades gr  on gr.id  = str.grade_id
  left join public.academic_years yr   on yr.id  = str.year_id
  where st.id = p_student_id;

  if v_out is null then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.people_get_student(uuid) from public;
grant execute on function public.people_get_student(uuid) to authenticated;

create or replace function public.people_get_student_history(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_stream_hist jsonb;
  v_audit_hist  jsonb;
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', 'stream',
    'occurred_at', h.started_on::timestamptz,
    'occurred_on', h.started_on,
    'stream_id', h.stream_id,
    'stream_name', s.name,
    'grade_name', g.name,
    'reason', h.reason,
    'ended_on', h.ended_on
  ) order by h.started_on desc), '[]'::jsonb)
  into v_stream_hist
  from public.student_stream_history h
  left join public.academic_streams s on s.id = h.stream_id
  left join public.academic_grades g on g.id = s.grade_id
  where h.student_id = p_student_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', 'audit',
    'occurred_at', a.created_at,
    'event_type', a.event_type,
    'target_ref', a.target_ref,
    'payload', a.payload
  ) order by a.created_at desc), '[]'::jsonb)
  into v_audit_hist
  from public.permission_audit a
  where a.target_ref = 'student:' || p_student_id::text
    and a.created_at >= coalesce(
      (select max(started_on)::timestamptz from public.student_stream_history where student_id = p_student_id),
      '1970-01-01'::timestamptz
    );

  return v_stream_hist || v_audit_hist;
end;
$$;

revoke all on function public.people_get_student_history(uuid) from public;
grant execute on function public.people_get_student_history(uuid) to authenticated;

-- Main create. Accepts payload from BOTH the manual form (rich) and the
-- legacy importer (minimal, from backend/app/imports/students.py).
create or replace function public.people_create_student(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor         uuid := auth.uid();
  v_first         text := trim(coalesce(p_payload->>'first_name', ''));
  v_last          text := trim(coalesce(p_payload->>'last_name', ''));
  v_other         text := nullif(trim(coalesce(p_payload->>'other_names', '')), '');
  v_dob           date := nullif(p_payload->>'date_of_birth','')::date;
  v_gender        text := lower(coalesce(p_payload->>'gender', ''));
  v_admission     text := nullif(trim(coalesce(p_payload->>'admission_number','')), '');
  v_status        text := coalesce(p_payload->>'status','active');
  v_enrolled_on   date := coalesce(nullif(p_payload->>'enrolled_on','')::date, current_date);
  v_medical_notes text := nullif(p_payload->>'medical_notes','');
  v_medical_alert boolean := coalesce((p_payload->>'medical_alert')::boolean, false);
  v_stream_id     uuid := nullif(p_payload->>'stream_id','')::uuid;
  v_student_id    uuid;
  v_grade_id      uuid;
  v_year_id       uuid;
begin
  if not public.has_permission(v_actor, 'people.student.create') then
    raise exception 'Missing people.student.create' using errcode = '42501';
  end if;

  if v_first = '' then
    raise exception 'first_name is required' using errcode = '22023';
  end if;
  if v_last = '' then
    raise exception 'last_name is required' using errcode = '22023';
  end if;
  if v_dob is null then
    raise exception 'date_of_birth is required' using errcode = '22023';
  end if;
  if v_gender not in ('female','male','other','unspecified') then
    raise exception 'invalid gender: %', v_gender using errcode = '22023';
  end if;
  if v_status not in ('active','suspended','graduated','transferred','withdrawn','expelled') then
    raise exception 'invalid status: %', v_status using errcode = '22023';
  end if;
  if v_medical_notes is not null
     and not public.has_permission(v_actor, 'people.student.medical.update') then
    raise exception 'Cannot set medical notes without people.student.medical.update'
      using errcode = '42501';
  end if;

  if v_admission is null then
    v_admission := public.people_alloc_admission_number();
  end if;

  insert into public.students (
    admission_number, first_name, last_name, other_names, date_of_birth, gender,
    nationality, religion, photo_url, phone, email,
    address_line, address_city, address_county, postal_code,
    status, enrolled_on, medical_notes, medical_alert, previous_school
  ) values (
    v_admission, v_first, v_last, v_other, v_dob, v_gender,
    nullif(p_payload->>'nationality',''), nullif(p_payload->>'religion',''),
    nullif(p_payload->>'photo_url',''),
    nullif(p_payload->>'phone',''), nullif(p_payload->>'email',''),
    nullif(p_payload->>'address_line',''), nullif(p_payload->>'address_city',''),
    nullif(p_payload->>'address_county',''), nullif(p_payload->>'postal_code',''),
    v_status, v_enrolled_on, v_medical_notes, v_medical_alert,
    nullif(p_payload->>'previous_school','')
  )
  returning id into v_student_id;

  if v_stream_id is not null then
    select grade_id, year_id into v_grade_id, v_year_id
    from public.academic_streams where id = v_stream_id and is_active = true;
    if v_grade_id is null then
      raise exception 'Stream not found or inactive' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.academic_years
      where id = v_year_id and locked_at is not null
    ) then
      raise exception 'Year is locked' using errcode = '42501';
    end if;

    insert into public.student_stream_history
      (student_id, stream_id, started_on, changed_by, reason)
    values
      (v_student_id, v_stream_id, v_enrolled_on, v_actor, 'Initial enrolment');

    update public.students set current_stream_id = v_stream_id where id = v_student_id;
  end if;

  perform public.fn_permission_audit(
    'people.student.created', v_actor, null, 'student:' || v_student_id::text,
    jsonb_build_object(
      'admission_number', v_admission,
      'stream_id', v_stream_id
    )
  );

  perform pg_notify(
    'people_student_events',
    jsonb_build_object(
      'kind', 'student.created',
      'student_id', v_student_id,
      'status', v_status
    )::text
  );

  return v_student_id;
end;
$$;

revoke all on function public.people_create_student(jsonb) from public;
grant execute on function public.people_create_student(jsonb) to authenticated;

create or replace function public.people_update_student(
  p_student_id uuid,
  p_patch      jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor          uuid := auth.uid();
  v_student        record;
  v_medical_notes  text;
begin
  if not public.has_permission(v_actor, 'people.student.update') then
    raise exception 'Missing people.student.update' using errcode = '42501';
  end if;

  select * into v_student from public.students where id = p_student_id;
  if v_student.id is null then
    raise exception 'Student not found' using errcode = '02000';
  end if;

  if p_patch ? 'medical_notes' or p_patch ? 'medical_alert' then
    if not public.has_permission(v_actor, 'people.student.medical.update') then
      raise exception 'Cannot modify medical fields without people.student.medical.update'
        using errcode = '42501';
    end if;
  end if;

  v_medical_notes := case
    when p_patch ? 'medical_notes' then nullif(p_patch->>'medical_notes','')
    else v_student.medical_notes
  end;

  update public.students set
    first_name       = coalesce(nullif(trim(p_patch->>'first_name'),''), first_name),
    last_name        = coalesce(nullif(trim(p_patch->>'last_name'),''), last_name),
    other_names      = case when p_patch ? 'other_names' then nullif(trim(p_patch->>'other_names'),'') else other_names end,
    date_of_birth    = coalesce((p_patch->>'date_of_birth')::date, date_of_birth),
    gender           = coalesce(nullif(p_patch->>'gender',''), gender),
    nationality      = case when p_patch ? 'nationality' then nullif(p_patch->>'nationality','') else nationality end,
    religion         = case when p_patch ? 'religion' then nullif(p_patch->>'religion','') else religion end,
    photo_url        = case when p_patch ? 'photo_url' then nullif(p_patch->>'photo_url','') else photo_url end,
    phone            = case when p_patch ? 'phone' then nullif(p_patch->>'phone','') else phone end,
    email            = case when p_patch ? 'email' then nullif(p_patch->>'email','') else email end,
    address_line     = case when p_patch ? 'address_line' then nullif(p_patch->>'address_line','') else address_line end,
    address_city     = case when p_patch ? 'address_city' then nullif(p_patch->>'address_city','') else address_city end,
    address_county   = case when p_patch ? 'address_county' then nullif(p_patch->>'address_county','') else address_county end,
    postal_code      = case when p_patch ? 'postal_code' then nullif(p_patch->>'postal_code','') else postal_code end,
    enrolled_on      = coalesce((p_patch->>'enrolled_on')::date, enrolled_on),
    medical_notes    = v_medical_notes,
    medical_alert    = coalesce((p_patch->>'medical_alert')::boolean, medical_alert),
    previous_school  = case when p_patch ? 'previous_school' then nullif(p_patch->>'previous_school','') else previous_school end
  where id = p_student_id;

  perform public.fn_permission_audit(
    'people.student.updated', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object('patch_keys', (
      select jsonb_agg(k) from jsonb_object_keys(p_patch) k
    ))
  );

  perform pg_notify(
    'people_student_events',
    jsonb_build_object('kind', 'student.updated', 'student_id', p_student_id)::text
  );
end;
$$;

revoke all on function public.people_update_student(uuid, jsonb) from public;
grant execute on function public.people_update_student(uuid, jsonb) to authenticated;

create or replace function public.people_transfer_student(
  p_student_id     uuid,
  p_to_stream_id   uuid,
  p_effective_date date,
  p_reason         text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor      uuid := auth.uid();
  v_student    record;
  v_new_stream record;
  v_old_hist   record;
begin
  if not public.has_permission(v_actor, 'people.student.transfer_stream') then
    raise exception 'Missing people.student.transfer_stream' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;
  if p_effective_date is null then
    p_effective_date := current_date;
  end if;

  select * into v_student from public.students where id = p_student_id;
  if v_student.id is null then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  if v_student.status not in ('active','suspended') then
    raise exception 'Student is not active' using errcode = '22023';
  end if;

  select * into v_new_stream from public.academic_streams
  where id = p_to_stream_id and is_active = true;
  if v_new_stream.id is null then
    raise exception 'Target stream not found or inactive' using errcode = '22023';
  end if;
  if v_student.current_stream_id = p_to_stream_id then
    raise exception 'Student is already in that stream' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.academic_years
    where id = v_new_stream.year_id and locked_at is not null
  ) then
    raise exception 'Target year is locked' using errcode = '42501';
  end if;

  select * into v_old_hist from public.student_stream_history
  where student_id = p_student_id and ended_on is null
  limit 1;

  if v_old_hist.id is not null then
    update public.student_stream_history
    set ended_on = p_effective_date - 1,
        moved_to_stream_id = p_to_stream_id
    where id = v_old_hist.id;
  end if;

  insert into public.student_stream_history
    (student_id, stream_id, started_on, changed_by, reason)
  values
    (p_student_id, p_to_stream_id, p_effective_date, v_actor, p_reason);

  update public.students set current_stream_id = p_to_stream_id where id = p_student_id;

  perform public.fn_permission_audit(
    'people.student.transferred', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object(
      'from_stream_id', v_student.current_stream_id,
      'to_stream_id',   p_to_stream_id,
      'effective_date', p_effective_date,
      'reason',         p_reason
    )
  );

  perform pg_notify(
    'people_student_events',
    jsonb_build_object(
      'kind', 'student.transferred',
      'student_id', p_student_id,
      'from_stream_id', v_student.current_stream_id,
      'to_stream_id', p_to_stream_id
    )::text
  );
end;
$$;

revoke all on function public.people_transfer_student(uuid, uuid, date, text) from public;
grant execute on function public.people_transfer_student(uuid, uuid, date, text) to authenticated;

create or replace function public.people_bulk_transfer_students(
  p_student_ids    uuid[],
  p_to_stream_id   uuid,
  p_effective_date date,
  p_reason         text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_sid    uuid;
  v_ok     jsonb := '[]'::jsonb;
  v_fail   jsonb := '[]'::jsonb;
  v_name   text;
begin
  if not public.has_permission(v_actor, 'people.student.transfer_stream') then
    raise exception 'Missing people.student.transfer_stream' using errcode = '42501';
  end if;
  if p_student_ids is null or array_length(p_student_ids, 1) = 0 then
    raise exception 'No students provided' using errcode = '22023';
  end if;

  foreach v_sid in array p_student_ids loop
    begin
      select full_name into v_name from public.students where id = v_sid;
      perform public.people_transfer_student(
        v_sid, p_to_stream_id, p_effective_date, p_reason
      );
      v_ok := v_ok || jsonb_build_array(
        jsonb_build_object('id', v_sid, 'name', v_name)
      );
    exception when others then
      v_fail := v_fail || jsonb_build_array(
        jsonb_build_object('id', v_sid, 'name', v_name, 'error', sqlerrm)
      );
    end;
  end loop;

  return jsonb_build_object('succeeded', v_ok, 'failed', v_fail);
end;
$$;

revoke all on function public.people_bulk_transfer_students(uuid[], uuid, date, text) from public;
grant execute on function public.people_bulk_transfer_students(uuid[], uuid, date, text) to authenticated;

create or replace function public.people_change_student_status(
  p_student_id     uuid,
  p_new_status     text,
  p_effective_date date,
  p_reason         text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_student record;
  v_exits   text[] := array['graduated','transferred','withdrawn','expelled'];
  v_was_exit boolean;
  v_is_exit  boolean;
begin
  if not public.has_permission(v_actor, 'people.student.change_status') then
    raise exception 'Missing people.student.change_status' using errcode = '42501';
  end if;
  if p_new_status not in ('active','suspended','graduated','transferred','withdrawn','expelled') then
    raise exception 'invalid status: %', p_new_status using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  select * into v_student from public.students where id = p_student_id;
  if v_student.id is null then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  if v_student.status = p_new_status then
    raise exception 'Student is already in that status' using errcode = '22023';
  end if;

  v_was_exit := v_student.status = any(v_exits);
  v_is_exit  := p_new_status       = any(v_exits);

  if v_is_exit and not v_was_exit then
    update public.student_stream_history
    set ended_on = coalesce(p_effective_date, current_date) - 1
    where student_id = p_student_id and ended_on is null;

    update public.students
    set status = p_new_status,
        exited_on = coalesce(p_effective_date, current_date),
        exit_reason = p_reason,
        current_stream_id = null
    where id = p_student_id;
  elsif v_was_exit and not v_is_exit then
    update public.students
    set status = p_new_status,
        exited_on = null,
        exit_reason = null
    where id = p_student_id;
  else
    update public.students
    set status = p_new_status
    where id = p_student_id;
  end if;

  perform public.fn_permission_audit(
    'people.student.status_changed', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object(
      'from_status', v_student.status,
      'to_status', p_new_status,
      'effective_date', coalesce(p_effective_date, current_date),
      'reason', p_reason
    )
  );

  perform pg_notify(
    'people_student_events',
    jsonb_build_object(
      'kind', 'student.status_changed',
      'student_id', p_student_id,
      'from_status', v_student.status,
      'to_status', p_new_status
    )::text
  );
end;
$$;

revoke all on function public.people_change_student_status(uuid, text, date, text) from public;
grant execute on function public.people_change_student_status(uuid, text, date, text) to authenticated;

create or replace function public.people_set_student_photo(
  p_student_id uuid,
  p_photo_path text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'people.student.update') then
    raise exception 'Missing people.student.update' using errcode = '42501';
  end if;

  update public.students
  set photo_url = nullif(p_photo_path, '')
  where id = p_student_id;

  perform public.fn_permission_audit(
    'people.student.photo_set', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object('photo_path', p_photo_path)
  );
end;
$$;

revoke all on function public.people_set_student_photo(uuid, text) from public;
grant execute on function public.people_set_student_photo(uuid, text) to authenticated;

-- =============================================================================
-- 8. Realtime publication
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'students'
  ) then
    alter publication supabase_realtime add table public.students;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'student_stream_history'
  ) then
    alter publication supabase_realtime add table public.student_stream_history;
  end if;
end $$;