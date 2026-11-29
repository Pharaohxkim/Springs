-- 0017_people_staff.sql — Domain 2 Part 2.3: Staff records
-- Owner: Domain 2 freeze contract
-- Depends on: 0001–0016.
--
-- Adds:
--   • 3 columns on people_settings for employee numbering
--   • public.staff_records (employment data; role assignment lives on user_roles)
--   • 9 RPCs (all guarded, audited)
--   • pg_notify channel: people_staff_events
--
-- Deactivation flow (people_deactivate_staff) atomically:
--   1. Sets is_active = false, date_exited = today, exit_reason = reason
--   2. Revokes every active user_roles row for the profile
--   3. Writes one consolidated audit row with the revoked role list
--   4. pg_notify staff.deactivated
-- Reactivation restores is_active only. Admin must re-assign roles.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.identity_profiles') is null then
    raise exception 'Domain 0 missing: public.identity_profiles';
  end if;
  if to_regclass('public.people_settings') is null then
    raise exception 'Part 2.1 missing: public.people_settings';
  end if;
  if not exists (select 1 from public.permissions where code = 'people.staff.deactivate') then
    raise exception 'Part 2.1 missing: people.staff.deactivate permission';
  end if;
end $$;

-- =============================================================================
-- 1. Extend people_settings
-- =============================================================================

alter table public.people_settings
  add column if not exists employee_prefix text not null default 'SSA-EMP';
alter table public.people_settings
  add column if not exists employee_format text not null default '{prefix}-{year}-{seq:04}';
alter table public.people_settings
  add column if not exists employee_next_sequence int not null default 1
  check (employee_next_sequence > 0);

-- =============================================================================
-- 2. staff_records
-- =============================================================================

create table if not exists public.staff_records (
  id                       uuid primary key default gen_random_uuid(),
  school_id                uuid not null default public.ssa_school_id(),
  profile_id               uuid not null references auth.users(id) on delete cascade,
  employee_number          text not null,
  full_name                text not null,
  position                 text not null,
  department               text,
  employment_type          text not null
                           check (employment_type in ('permanent','contract','casual','intern')),
  tsc_number               text,
  national_id              text,
  kra_pin                  text,
  nssf_number              text,
  nhif_number              text,
  date_of_birth            date,
  gender                   text check (gender in ('female','male','other','unspecified')),
  phone                    text,
  email                    text,
  emergency_contact_name   text,
  emergency_contact_phone  text,
  qualifications           text,
  date_hired               date not null,
  date_exited              date,
  exit_reason              text,
  is_active                boolean not null default true,
  notes                    text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint staff_dates_check check (date_exited is null or date_exited >= date_hired),
  constraint staff_active_exit_check check (
    (is_active = true and date_exited is null)
    or (is_active = false)
  )
);

create unique index if not exists staff_employee_number_uniq
  on public.staff_records (school_id, employee_number);
create unique index if not exists staff_profile_uniq
  on public.staff_records (profile_id);
create index if not exists staff_active_idx
  on public.staff_records (school_id, is_active);
create index if not exists staff_name_search_idx
  on public.staff_records (school_id, lower(full_name));
create index if not exists staff_department_idx
  on public.staff_records (school_id, department) where department is not null;

create trigger staff_touch
  before update on public.staff_records
  for each row execute function public.fn_touch_updated_at();

-- =============================================================================
-- 3. RLS
-- =============================================================================

alter table public.staff_records enable row level security;
create policy staff_read on public.staff_records
  for select using (
    (select public.has_permission((select auth.uid()), 'people.staff.read'))
    or profile_id = (select auth.uid())
  );

-- =============================================================================
-- 4. Helpers
-- =============================================================================

create or replace function public.people_alloc_employee_number()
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
  set employee_next_sequence = employee_next_sequence + 1
  where id = 1
  returning employee_prefix, employee_format, employee_next_sequence - 1
  into v_prefix, v_format, v_seq;

  v_result := replace(v_format, '{prefix}', v_prefix);
  v_result := replace(v_result, '{year}', v_year);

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

revoke all on function public.people_alloc_employee_number() from public;

-- =============================================================================
-- 5. RPCs — Reads
-- =============================================================================

create or replace function public.people_next_employee_number()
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
  if not public.has_permission(auth.uid(), 'people.staff.create') then
    raise exception 'Missing people.staff.create' using errcode = '42501';
  end if;

  select employee_prefix, employee_format, employee_next_sequence
  into v_prefix, v_format, v_seq
  from public.people_settings where id = 1;

  v_result := replace(v_format, '{prefix}', v_prefix);
  v_result := replace(v_format, '{year}', to_char(current_date, 'YYYY'));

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

revoke all on function public.people_next_employee_number() from public;
grant execute on function public.people_next_employee_number() to authenticated;

create or replace function public.people_list_staff(
  p_search      text default null,
  p_department  text default null,
  p_active      boolean default true,
  p_limit       int default 50,
  p_offset      int default 0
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
  if not public.has_permission(v_actor, 'people.staff.read') then
    raise exception 'Missing people.staff.read' using errcode = '42501';
  end if;

  with base as (
    select
      s.id,
      s.employee_number,
      s.full_name,
      s.position,
      s.department,
      s.employment_type,
      s.date_hired,
      s.date_exited,
      s.is_active,
      s.phone,
      s.email,
      s.profile_id,
      (select count(*) from public.user_roles ur
        where ur.user_id = s.profile_id and ur.revoked_at is null)::int
        as active_role_count
    from public.staff_records s
    where (p_search is null or p_search = ''
        or s.full_name ilike '%' || p_search || '%'
        or s.employee_number ilike '%' || p_search || '%'
        or coalesce(s.position, '') ilike '%' || p_search || '%')
      and (p_department is null or p_department = '' or s.department = p_department)
      and (p_active is null or s.is_active = p_active)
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

revoke all on function public.people_list_staff(text, text, boolean, int, int) from public;
grant execute on function public.people_list_staff(text, text, boolean, int, int) to authenticated;

create or replace function public.people_list_staff_departments()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select jsonb_agg(distinct department order by department)
     from public.staff_records
     where department is not null and school_id = (select public.ssa_school_id())
       and (select public.has_permission((select auth.uid()), 'people.staff.read'))),
    '[]'::jsonb
  );
$$;

revoke all on function public.people_list_staff_departments() from public;
grant execute on function public.people_list_staff_departments() to authenticated;

create or replace function public.people_get_staff(p_staff_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_out   jsonb;
begin
  if not public.has_permission(v_actor, 'people.staff.read')
     and not exists (
       select 1 from public.staff_records s
       where s.id = p_staff_id and s.profile_id = v_actor
     ) then
    raise exception 'Missing people.staff.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', s.id,
    'employee_number', s.employee_number,
    'full_name', s.full_name,
    'position', s.position,
    'department', s.department,
    'employment_type', s.employment_type,
    'tsc_number', s.tsc_number,
    'national_id', s.national_id,
    'kra_pin', s.kra_pin,
    'nssf_number', s.nssf_number,
    'nhif_number', s.nhif_number,
    'date_of_birth', s.date_of_birth,
    'gender', s.gender,
    'phone', s.phone,
    'email', s.email,
    'emergency_contact_name', s.emergency_contact_name,
    'emergency_contact_phone', s.emergency_contact_phone,
    'qualifications', s.qualifications,
    'date_hired', s.date_hired,
    'date_exited', s.date_exited,
    'exit_reason', s.exit_reason,
    'is_active', s.is_active,
    'notes', s.notes,
    'profile_id', s.profile_id,
    'active_roles', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'role_code', r.code,
        'role_name', r.name,
        'sub_role', ur.sub_role,
        'granted_at', ur.granted_at
      ) order by r.name)
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = s.profile_id and ur.revoked_at is null),
      '[]'::jsonb
    ),
    'created_at', s.created_at,
    'updated_at', s.updated_at
  )
  into v_out
  from public.staff_records s
  where s.id = p_staff_id;

  if v_out is null then
    raise exception 'Staff record not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.people_get_staff(uuid) from public;
grant execute on function public.people_get_staff(uuid) to authenticated;

create or replace function public.people_get_my_staff_record()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if v_actor is null then
    return null;
  end if;
  select id into v_id from public.staff_records where profile_id = v_actor;
  if v_id is null then
    return null;
  end if;
  return public.people_get_staff(v_id);
end;
$$;

revoke all on function public.people_get_my_staff_record() from public;
grant execute on function public.people_get_my_staff_record() to authenticated;

-- Users who have at least one non-guardian, non-student role, and no staff
-- record yet. Used by StaffNewPage to let the admin pick.
create or replace function public.people_list_unrecorded_staff_users(
  p_search text default null,
  p_limit  int default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'people.staff.create') then
    raise exception 'Missing people.staff.create' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'profile_id', u.id,
      'full_name', coalesce(ip.full_name, u.email),
      'email', u.email,
      'roles', (
        select jsonb_agg(jsonb_build_object(
          'role_code', r.code, 'role_name', r.name, 'sub_role', ur.sub_role
        ) order by r.name)
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = u.id and ur.revoked_at is null
      )
    ) order by coalesce(ip.full_name, u.email))
    from auth.users u
    left join public.identity_profiles ip on ip.id = u.id
    where not exists (
      select 1 from public.staff_records s where s.profile_id = u.id
    )
    and exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = u.id and ur.revoked_at is null
        and r.code not in ('guardian','student')
    )
    and (p_search is null or p_search = ''
      or coalesce(ip.full_name, u.email) ilike '%' || p_search || '%'
      or u.email ilike '%' || p_search || '%')
    limit greatest(p_limit, 1)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_unrecorded_staff_users(text, int) from public;
grant execute on function public.people_list_unrecorded_staff_users(text, int) to authenticated;

-- =============================================================================
-- 6. RPCs — Writes
-- =============================================================================

create or replace function public.people_create_staff(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_profile_id  uuid := nullif(p_payload->>'profile_id', '')::uuid;
  v_full_name   text := trim(coalesce(p_payload->>'full_name', ''));
  v_position    text := trim(coalesce(p_payload->>'position', ''));
  v_emp_type    text := coalesce(p_payload->>'employment_type', '');
  v_date_hired  date := nullif(p_payload->>'date_hired','')::date;
  v_employee    text := nullif(trim(coalesce(p_payload->>'employee_number','')), '');
  v_id          uuid;
  v_gender      text := nullif(p_payload->>'gender','');
begin
  if not public.has_permission(v_actor, 'people.staff.create') then
    raise exception 'Missing people.staff.create' using errcode = '42501';
  end if;
  if v_profile_id is null then
    raise exception 'profile_id is required' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = v_profile_id) then
    raise exception 'User not found: %', v_profile_id using errcode = '02000';
  end if;
  if exists (select 1 from public.staff_records where profile_id = v_profile_id) then
    raise exception 'Staff record already exists for this user' using errcode = '23505';
  end if;
  if v_full_name = '' then
    raise exception 'full_name is required' using errcode = '22023';
  end if;
  if v_position = '' then
    raise exception 'position is required' using errcode = '22023';
  end if;
  if v_emp_type not in ('permanent','contract','casual','intern') then
    raise exception 'invalid employment_type' using errcode = '22023';
  end if;
  if v_date_hired is null then
    raise exception 'date_hired is required' using errcode = '22023';
  end if;
  if v_gender is not null and v_gender not in ('female','male','other','unspecified') then
    raise exception 'invalid gender' using errcode = '22023';
  end if;

  if v_employee is null then
    v_employee := public.people_alloc_employee_number();
  end if;

  insert into public.staff_records (
    profile_id, employee_number, full_name, position, department,
    employment_type, tsc_number, national_id, kra_pin, nssf_number, nhif_number,
    date_of_birth, gender, phone, email,
    emergency_contact_name, emergency_contact_phone,
    qualifications, date_hired, notes
  ) values (
    v_profile_id, v_employee, v_full_name, v_position,
    nullif(p_payload->>'department',''),
    v_emp_type,
    nullif(p_payload->>'tsc_number',''),
    nullif(p_payload->>'national_id',''),
    nullif(p_payload->>'kra_pin',''),
    nullif(p_payload->>'nssf_number',''),
    nullif(p_payload->>'nhif_number',''),
    nullif(p_payload->>'date_of_birth','')::date,
    v_gender,
    nullif(p_payload->>'phone',''),
    nullif(p_payload->>'email',''),
    nullif(p_payload->>'emergency_contact_name',''),
    nullif(p_payload->>'emergency_contact_phone',''),
    nullif(p_payload->>'qualifications',''),
    v_date_hired,
    nullif(p_payload->>'notes','')
  )
  returning id into v_id;

  perform public.fn_permission_audit(
    'people.staff.created', v_actor, null, 'staff:' || v_id::text,
    jsonb_build_object('employee_number', v_employee, 'position', v_position)
  );

  perform pg_notify(
    'people_staff_events',
    jsonb_build_object('kind', 'staff.created', 'staff_id', v_id)::text
  );

  return v_id;
end;
$$;

revoke all on function public.people_create_staff(jsonb) from public;
grant execute on function public.people_create_staff(jsonb) to authenticated;

create or replace function public.people_update_staff(
  p_staff_id uuid,
  p_patch    jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_record record;
begin
  if not public.has_permission(v_actor, 'people.staff.update') then
    raise exception 'Missing people.staff.update' using errcode = '42501';
  end if;

  select * into v_record from public.staff_records where id = p_staff_id;
  if v_record.id is null then
    raise exception 'Staff record not found' using errcode = '02000';
  end if;

  update public.staff_records set
    full_name               = coalesce(nullif(trim(p_patch->>'full_name'),''), full_name),
    position                = coalesce(nullif(trim(p_patch->>'position'),''), position),
    department              = case when p_patch ? 'department'
      then nullif(p_patch->>'department','') else department end,
    employment_type         = coalesce(nullif(p_patch->>'employment_type',''), employment_type),
    tsc_number              = case when p_patch ? 'tsc_number'
      then nullif(p_patch->>'tsc_number','') else tsc_number end,
    national_id             = case when p_patch ? 'national_id'
      then nullif(p_patch->>'national_id','') else national_id end,
    kra_pin                 = case when p_patch ? 'kra_pin'
      then nullif(p_patch->>'kra_pin','') else kra_pin end,
    nssf_number             = case when p_patch ? 'nssf_number'
      then nullif(p_patch->>'nssf_number','') else nssf_number end,
    nhif_number             = case when p_patch ? 'nhif_number'
      then nullif(p_patch->>'nhif_number','') else nhif_number end,
    date_of_birth           = case when p_patch ? 'date_of_birth'
      then nullif(p_patch->>'date_of_birth','')::date else date_of_birth end,
    gender                  = case when p_patch ? 'gender'
      then nullif(p_patch->>'gender','') else gender end,
    phone                   = case when p_patch ? 'phone'
      then nullif(p_patch->>'phone','') else phone end,
    email                   = case when p_patch ? 'email'
      then nullif(p_patch->>'email','') else email end,
    emergency_contact_name  = case when p_patch ? 'emergency_contact_name'
      then nullif(p_patch->>'emergency_contact_name','') else emergency_contact_name end,
    emergency_contact_phone = case when p_patch ? 'emergency_contact_phone'
      then nullif(p_patch->>'emergency_contact_phone','') else emergency_contact_phone end,
    qualifications          = case when p_patch ? 'qualifications'
      then nullif(p_patch->>'qualifications','') else qualifications end,
    date_hired              = coalesce((p_patch->>'date_hired')::date, date_hired),
    notes                   = case when p_patch ? 'notes'
      then nullif(p_patch->>'notes','') else notes end
  where id = p_staff_id;

  perform public.fn_permission_audit(
    'people.staff.updated', v_actor, null, 'staff:' || p_staff_id::text,
    jsonb_build_object('patch_keys', (
      select jsonb_agg(k) from jsonb_object_keys(p_patch) k
    ))
  );

  perform pg_notify(
    'people_staff_events',
    jsonb_build_object('kind', 'staff.updated', 'staff_id', p_staff_id)::text
  );
end;
$$;

revoke all on function public.people_update_staff(uuid, jsonb) from public;
grant execute on function public.people_update_staff(uuid, jsonb) to authenticated;

create or replace function public.people_deactivate_staff(
  p_staff_id uuid,
  p_reason   text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor           uuid := auth.uid();
  v_record          record;
  v_revoked_roles   text[] := '{}';
  v_role_code       text;
  v_admin           uuid;
begin
  if not public.has_permission(v_actor, 'people.staff.deactivate') then
    raise exception 'Missing people.staff.deactivate' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
  end if;

  select * into v_record from public.staff_records where id = p_staff_id;
  if v_record.id is null then
    raise exception 'Staff record not found' using errcode = '02000';
  end if;
  if not v_record.is_active then
    raise exception 'Staff record is already inactive' using errcode = '22023';
  end if;
  if v_record.profile_id = v_actor then
    raise exception 'Cannot deactivate yourself' using errcode = '42501';
  end if;

  -- Collect roles about to be revoked
  for v_role_code in
    select r.code
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_record.profile_id and ur.revoked_at is null
  loop
    v_revoked_roles := array_append(v_revoked_roles, v_role_code);
  end loop;

  -- Revoke all active roles
  update public.user_roles
  set revoked_at = now(), revoked_by = v_actor, revocation_reason = p_reason
  where user_id = v_record.profile_id and revoked_at is null;

  -- Deactivate staff record
  update public.staff_records
  set is_active = false, date_exited = current_date, exit_reason = p_reason
  where id = p_staff_id;

  perform public.fn_permission_audit(
    'people.staff.deactivated', v_actor, v_record.profile_id,
    'staff:' || p_staff_id::text,
    jsonb_build_object(
      'reason', p_reason,
      'revoked_roles', to_jsonb(v_revoked_roles)
    )
  );

  perform pg_notify(
    'people_staff_events',
    jsonb_build_object(
      'kind', 'staff.deactivated',
      'staff_id', p_staff_id,
      'profile_id', v_record.profile_id
    )::text
  );

  -- Notify admins (best-effort — uses foundation emit_notification if available)
  begin
    for v_admin in
      select distinct ur.user_id
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.revoked_at is null
        and r.code in ('super_admin','principal')
    loop
      perform public.emit_notification(
        v_admin,
        'people.staff_deactivated',
        format('Staff deactivated: %s', v_record.full_name),
        format('%s was deactivated. Reason: %s', v_record.full_name, p_reason),
        jsonb_build_object('staff_id', p_staff_id),
        format('/people/staff/%s', p_staff_id)
      );
    end loop;
  exception when others then
    null; -- Never fail the deactivation because notifications failed
  end;
end;
$$;

revoke all on function public.people_deactivate_staff(uuid, text) from public;
grant execute on function public.people_deactivate_staff(uuid, text) to authenticated;

create or replace function public.people_reactivate_staff(p_staff_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_record record;
begin
  if not public.has_permission(v_actor, 'people.staff.deactivate') then
    raise exception 'Missing people.staff.deactivate' using errcode = '42501';
  end if;

  select * into v_record from public.staff_records where id = p_staff_id;
  if v_record.id is null then
    raise exception 'Staff record not found' using errcode = '02000';
  end if;
  if v_record.is_active then
    raise exception 'Staff record is already active' using errcode = '22023';
  end if;

  update public.staff_records
  set is_active = true, date_exited = null, exit_reason = null
  where id = p_staff_id;

  perform public.fn_permission_audit(
    'people.staff.reactivated', v_actor, v_record.profile_id,
    'staff:' || p_staff_id::text,
    jsonb_build_object('previous_exit_reason', v_record.exit_reason)
  );

  perform pg_notify(
    'people_staff_events',
    jsonb_build_object(
      'kind', 'staff.reactivated',
      'staff_id', p_staff_id,
      'profile_id', v_record.profile_id
    )::text
  );
end;
$$;

revoke all on function public.people_reactivate_staff(uuid) from public;
grant execute on function public.people_reactivate_staff(uuid) to authenticated;

-- =============================================================================
-- 7. Realtime
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'staff_records'
  ) then
    alter publication supabase_realtime add table public.staff_records;
  end if;
end $$;