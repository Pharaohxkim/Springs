-- 0016_people_guardians.sql — Domain 2 Part 2.2: Guardians + links
-- Owner: Domain 2 freeze contract
-- Depends on: 0001–0015.
--
-- Adds:
--   • public.guardians (soft-deletable via deleted_at)
--   • public.student_guardians (link table with relationship + flags)
--   • 12 RPCs (all guarded, audited)
--   • pg_notify channel: people_guardian_events (D-43)
--
-- Primary contact invariant: at most one is_primary per student. The RPCs
-- atomically demote the existing primary when promoting another.

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.students') is null then
    raise exception 'Part 2.1 missing: public.students';
  end if;
  if not exists (
    select 1 from public.permissions where code = 'people.guardian.create'
  ) then
    raise exception 'Part 2.1 missing: people.guardian.create permission';
  end if;
end $$;

-- =============================================================================
-- 1. Tables
-- =============================================================================

create table if not exists public.guardians (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid not null default public.ssa_school_id(),
  profile_id            uuid references auth.users(id) on delete set null,
  full_name             text not null,
  relationship_default  text,
  primary_phone         text not null,
  secondary_phone       text,
  email                 text,
  national_id           text,
  occupation            text,
  employer              text,
  address_line          text,
  address_city          text,
  address_county        text,
  notes                 text,
  deleted_at            timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create unique index if not exists guardians_profile_uniq
  on public.guardians (profile_id) where profile_id is not null;
create index if not exists guardians_name_idx
  on public.guardians (school_id, lower(full_name)) where deleted_at is null;
create index if not exists guardians_phone_idx
  on public.guardians (school_id, primary_phone) where deleted_at is null;

create trigger guardians_touch
  before update on public.guardians
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.student_guardians (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null default public.ssa_school_id(),
  student_id    uuid not null references public.students(id) on delete cascade,
  guardian_id   uuid not null references public.guardians(id) on delete restrict,
  relationship  text not null
                check (relationship in ('father','mother','guardian','sponsor','sibling','other')),
  is_primary    boolean not null default false,
  is_emergency  boolean not null default true,
  can_pickup    boolean not null default true,
  has_custody   boolean not null default true,
  notes         text,
  changed_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists student_guardians_link_uniq
  on public.student_guardians (student_id, guardian_id);
create unique index if not exists student_guardians_primary_uniq
  on public.student_guardians (student_id) where is_primary = true;
create index if not exists student_guardians_guardian_idx
  on public.student_guardians (guardian_id, student_id);

create trigger student_guardians_touch
  before update on public.student_guardians
  for each row execute function public.fn_touch_updated_at();

-- =============================================================================
-- 2. RLS
-- =============================================================================

alter table public.guardians enable row level security;
create policy guardians_read on public.guardians
  for select using (
    deleted_at is null
    and (
      (select public.has_permission((select auth.uid()), 'people.guardian.read'))
      or profile_id = (select auth.uid())
    )
  );

alter table public.student_guardians enable row level security;
create policy student_guardians_read on public.student_guardians
  for select using (
    (select public.has_permission((select auth.uid()), 'people.guardian.read'))
    or (select public.has_permission((select auth.uid()), 'people.student.read'))
    or exists (
      select 1 from public.guardians g
      where g.id = guardian_id and g.profile_id = (select auth.uid())
    )
  );

-- =============================================================================
-- 3. Helpers
-- =============================================================================

-- Demote the current primary for a student if any (used by link + promote RPCs).
create or replace function public.people_demote_primary_guardian(p_student_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.student_guardians
  set is_primary = false
  where student_id = p_student_id and is_primary = true;
$$;

revoke all on function public.people_demote_primary_guardian(uuid) from public;

-- =============================================================================
-- 4. Guardians RPCs
-- =============================================================================

create or replace function public.people_list_guardians(
  p_search        text default null,
  p_has_students  boolean default null,
  p_limit         int default 50,
  p_offset        int default 0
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
  if not public.has_permission(v_actor, 'people.guardian.read') then
    raise exception 'Missing people.guardian.read' using errcode = '42501';
  end if;

  with base as (
    select
      g.id,
      g.full_name,
      g.primary_phone,
      g.secondary_phone,
      g.email,
      g.relationship_default,
      g.address_city,
      g.created_at,
      (select count(*) from public.student_guardians sg
        where sg.guardian_id = g.id)::int as linked_students_count
    from public.guardians g
    where g.deleted_at is null
      and (p_search is null or p_search = ''
        or g.full_name ilike '%' || p_search || '%'
        or g.primary_phone ilike '%' || p_search || '%'
        or coalesce(g.email,'') ilike '%' || p_search || '%')
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.full_name), '[]'::jsonb)
  into v_total, v_items
  from base b
  where (p_has_students is null
    or (p_has_students = true and b.linked_students_count > 0)
    or (p_has_students = false and b.linked_students_count = 0));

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

revoke all on function public.people_list_guardians(text, boolean, int, int) from public;
grant execute on function public.people_list_guardians(text, boolean, int, int) to authenticated;

create or replace function public.people_search_guardians(
  p_query text,
  p_limit int default 10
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
  if not public.has_permission(v_actor, 'people.guardian.read') then
    raise exception 'Missing people.guardian.read' using errcode = '42501';
  end if;
  if p_query is null or length(trim(p_query)) < 2 then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', g.id,
      'full_name', g.full_name,
      'primary_phone', g.primary_phone,
      'email', g.email,
      'linked_students_count',
        (select count(*) from public.student_guardians sg where sg.guardian_id = g.id)
    ) order by g.full_name)
    from (
      select * from public.guardians g2
      where g2.deleted_at is null
        and (
          g2.full_name ilike '%' || p_query || '%'
          or g2.primary_phone ilike '%' || p_query || '%'
        )
      order by g2.full_name
      limit greatest(p_limit, 1)
    ) g
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_search_guardians(text, int) from public;
grant execute on function public.people_search_guardians(text, int) to authenticated;

create or replace function public.people_get_guardian(p_guardian_id uuid)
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
  if not public.has_permission(v_actor, 'people.guardian.read') then
    -- Allow guardian self-access
    if not exists (
      select 1 from public.guardians g
      where g.id = p_guardian_id and g.profile_id = v_actor
    ) then
      raise exception 'Missing people.guardian.read' using errcode = '42501';
    end if;
  end if;

  select jsonb_build_object(
    'id', g.id,
    'full_name', g.full_name,
    'relationship_default', g.relationship_default,
    'primary_phone', g.primary_phone,
    'secondary_phone', g.secondary_phone,
    'email', g.email,
    'national_id', g.national_id,
    'occupation', g.occupation,
    'employer', g.employer,
    'address', jsonb_build_object(
      'line', g.address_line,
      'city', g.address_city,
      'county', g.address_county
    ),
    'notes', g.notes,
    'linked_students', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'link_id', sg.id,
        'student_id', s.id,
        'full_name', s.full_name,
        'admission_number', s.admission_number,
        'status', s.status,
        'relationship', sg.relationship,
        'is_primary', sg.is_primary,
        'is_emergency', sg.is_emergency,
        'can_pickup', sg.can_pickup,
        'has_custody', sg.has_custody,
        'stream_name', str.name,
        'grade_name', gr.name,
        'photo_url', s.photo_url
      ) order by s.full_name)
      from public.student_guardians sg
      join public.students s on s.id = sg.student_id
      left join public.academic_streams str on str.id = s.current_stream_id
      left join public.academic_grades gr on gr.id = str.grade_id
      where sg.guardian_id = g.id),
      '[]'::jsonb
    ),
    'created_at', g.created_at,
    'updated_at', g.updated_at
  )
  into v_out
  from public.guardians g
  where g.id = p_guardian_id and g.deleted_at is null;

  if v_out is null then
    raise exception 'Guardian not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.people_get_guardian(uuid) from public;
grant execute on function public.people_get_guardian(uuid) to authenticated;

create or replace function public.people_create_guardian(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_name   text := trim(coalesce(p_payload->>'full_name', ''));
  v_phone  text := trim(coalesce(p_payload->>'primary_phone', ''));
  v_rel    text := nullif(trim(coalesce(p_payload->>'relationship_default', '')), '');
  v_id     uuid;
begin
  if not public.has_permission(v_actor, 'people.guardian.create') then
    raise exception 'Missing people.guardian.create' using errcode = '42501';
  end if;
  if v_name = '' then
    raise exception 'full_name is required' using errcode = '22023';
  end if;
  if v_phone = '' then
    raise exception 'primary_phone is required' using errcode = '22023';
  end if;
  if v_rel is not null and v_rel not in (
    'father','mother','guardian','sponsor','sibling','other'
  ) then
    raise exception 'invalid relationship_default' using errcode = '22023';
  end if;

  insert into public.guardians (
    full_name, relationship_default, primary_phone, secondary_phone,
    email, national_id, occupation, employer,
    address_line, address_city, address_county, notes
  ) values (
    v_name, v_rel, v_phone,
    nullif(p_payload->>'secondary_phone',''),
    nullif(p_payload->>'email',''),
    nullif(p_payload->>'national_id',''),
    nullif(p_payload->>'occupation',''),
    nullif(p_payload->>'employer',''),
    nullif(p_payload->>'address_line',''),
    nullif(p_payload->>'address_city',''),
    nullif(p_payload->>'address_county',''),
    nullif(p_payload->>'notes','')
  )
  returning id into v_id;

  perform public.fn_permission_audit(
    'people.guardian.created', v_actor, null, 'guardian:' || v_id::text,
    jsonb_build_object('full_name', v_name, 'primary_phone', v_phone)
  );

  perform pg_notify(
    'people_guardian_events',
    jsonb_build_object('kind', 'guardian.created', 'guardian_id', v_id)::text
  );

  return v_id;
end;
$$;

revoke all on function public.people_create_guardian(jsonb) from public;
grant execute on function public.people_create_guardian(jsonb) to authenticated;

create or replace function public.people_update_guardian(
  p_guardian_id uuid,
  p_patch       jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_g     record;
begin
  if not public.has_permission(v_actor, 'people.guardian.update') then
    raise exception 'Missing people.guardian.update' using errcode = '42501';
  end if;

  select * into v_g from public.guardians where id = p_guardian_id and deleted_at is null;
  if v_g.id is null then
    raise exception 'Guardian not found' using errcode = '02000';
  end if;

  update public.guardians set
    full_name        = coalesce(nullif(trim(p_patch->>'full_name'),''), full_name),
    relationship_default = case when p_patch ? 'relationship_default'
      then nullif(trim(p_patch->>'relationship_default'),'')
      else relationship_default end,
    primary_phone    = coalesce(nullif(p_patch->>'primary_phone',''), primary_phone),
    secondary_phone  = case when p_patch ? 'secondary_phone'
      then nullif(p_patch->>'secondary_phone','') else secondary_phone end,
    email            = case when p_patch ? 'email'
      then nullif(p_patch->>'email','') else email end,
    national_id      = case when p_patch ? 'national_id'
      then nullif(p_patch->>'national_id','') else national_id end,
    occupation       = case when p_patch ? 'occupation'
      then nullif(p_patch->>'occupation','') else occupation end,
    employer         = case when p_patch ? 'employer'
      then nullif(p_patch->>'employer','') else employer end,
    address_line     = case when p_patch ? 'address_line'
      then nullif(p_patch->>'address_line','') else address_line end,
    address_city     = case when p_patch ? 'address_city'
      then nullif(p_patch->>'address_city','') else address_city end,
    address_county   = case when p_patch ? 'address_county'
      then nullif(p_patch->>'address_county','') else address_county end,
    notes            = case when p_patch ? 'notes'
      then nullif(p_patch->>'notes','') else notes end
  where id = p_guardian_id;

  perform public.fn_permission_audit(
    'people.guardian.updated', v_actor, null, 'guardian:' || p_guardian_id::text,
    jsonb_build_object('patch_keys', (
      select jsonb_agg(k) from jsonb_object_keys(p_patch) k
    ))
  );

  perform pg_notify(
    'people_guardian_events',
    jsonb_build_object('kind', 'guardian.updated', 'guardian_id', p_guardian_id)::text
  );
end;
$$;

revoke all on function public.people_update_guardian(uuid, jsonb) from public;
grant execute on function public.people_update_guardian(uuid, jsonb) to authenticated;

-- =============================================================================
-- 5. Link management
-- =============================================================================

create or replace function public.people_link_guardian(
  p_student_id     uuid,
  p_guardian_id    uuid,
  p_relationship   text,
  p_is_primary     boolean,
  p_is_emergency   boolean,
  p_can_pickup     boolean,
  p_has_custody    boolean,
  p_notes          text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
  v_student record;
  v_guardian record;
begin
  if not public.has_permission(v_actor, 'people.guardian.link') then
    raise exception 'Missing people.guardian.link' using errcode = '42501';
  end if;
  if p_relationship not in ('father','mother','guardian','sponsor','sibling','other') then
    raise exception 'invalid relationship' using errcode = '22023';
  end if;

  select id, full_name into v_student from public.students where id = p_student_id;
  if v_student.id is null then
    raise exception 'Student not found' using errcode = '02000';
  end if;
  select id, full_name into v_guardian from public.guardians
    where id = p_guardian_id and deleted_at is null;
  if v_guardian.id is null then
    raise exception 'Guardian not found' using errcode = '02000';
  end if;

  if exists (
    select 1 from public.student_guardians
    where student_id = p_student_id and guardian_id = p_guardian_id
  ) then
    raise exception 'Guardian is already linked to this student' using errcode = '22023';
  end if;

  -- Primary is exclusive. If this link is becoming primary, demote any existing.
  if p_is_primary then
    perform public.people_demote_primary_guardian(p_student_id);
  end if;

  insert into public.student_guardians (
    student_id, guardian_id, relationship,
    is_primary, is_emergency, can_pickup, has_custody, notes, changed_by
  ) values (
    p_student_id, p_guardian_id, p_relationship,
    p_is_primary, p_is_emergency, p_can_pickup, p_has_custody, p_notes, v_actor
  )
  returning id into v_id;

  perform public.fn_permission_audit(
    'people.guardian.linked', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object(
      'guardian_id', p_guardian_id,
      'relationship', p_relationship,
      'is_primary', p_is_primary
    )
  );

  perform pg_notify(
    'people_guardian_events',
    jsonb_build_object(
      'kind', 'guardian.linked',
      'student_id', p_student_id,
      'guardian_id', p_guardian_id,
      'is_primary', p_is_primary
    )::text
  );

  return v_id;
end;
$$;

revoke all on function public.people_link_guardian(uuid, uuid, text, boolean, boolean, boolean, boolean, text) from public;
grant execute on function public.people_link_guardian(uuid, uuid, text, boolean, boolean, boolean, boolean, text) to authenticated;

create or replace function public.people_unlink_guardian(
  p_student_id  uuid,
  p_guardian_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_was_primary boolean;
begin
  if not public.has_permission(v_actor, 'people.guardian.unlink') then
    raise exception 'Missing people.guardian.unlink' using errcode = '42501';
  end if;

  select is_primary into v_was_primary
  from public.student_guardians
  where student_id = p_student_id and guardian_id = p_guardian_id;

  if v_was_primary is null then
    raise exception 'Link not found' using errcode = '02000';
  end if;

  delete from public.student_guardians
  where student_id = p_student_id and guardian_id = p_guardian_id;

  perform public.fn_permission_audit(
    'people.guardian.unlinked', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object('guardian_id', p_guardian_id, 'was_primary', v_was_primary)
  );

  perform pg_notify(
    'people_guardian_events',
    jsonb_build_object(
      'kind', 'guardian.unlinked',
      'student_id', p_student_id,
      'guardian_id', p_guardian_id
    )::text
  );
end;
$$;

revoke all on function public.people_unlink_guardian(uuid, uuid) from public;
grant execute on function public.people_unlink_guardian(uuid, uuid) to authenticated;

create or replace function public.people_set_guardian_link_flags(
  p_student_id   uuid,
  p_guardian_id  uuid,
  p_is_primary   boolean default null,
  p_is_emergency boolean default null,
  p_can_pickup   boolean default null,
  p_has_custody  boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'people.guardian.link') then
    raise exception 'Missing people.guardian.link' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.student_guardians
    where student_id = p_student_id and guardian_id = p_guardian_id
  ) then
    raise exception 'Link not found' using errcode = '02000';
  end if;

  -- Promoting to primary demotes the existing primary first.
  if p_is_primary = true then
    perform public.people_demote_primary_guardian(p_student_id);
  end if;

  update public.student_guardians set
    is_primary   = coalesce(p_is_primary, is_primary),
    is_emergency = coalesce(p_is_emergency, is_emergency),
    can_pickup   = coalesce(p_can_pickup, can_pickup),
    has_custody  = coalesce(p_has_custody, has_custody),
    changed_by   = v_actor
  where student_id = p_student_id and guardian_id = p_guardian_id;

  perform public.fn_permission_audit(
    'people.guardian.flags_changed', v_actor, null, 'student:' || p_student_id::text,
    jsonb_build_object(
      'guardian_id', p_guardian_id,
      'is_primary', p_is_primary,
      'is_emergency', p_is_emergency,
      'can_pickup', p_can_pickup,
      'has_custody', p_has_custody
    )
  );

  perform pg_notify(
    'people_guardian_events',
    jsonb_build_object(
      'kind', 'guardian.flags_changed',
      'student_id', p_student_id,
      'guardian_id', p_guardian_id
    )::text
  );
end;
$$;

revoke all on function public.people_set_guardian_link_flags(uuid, uuid, boolean, boolean, boolean, boolean) from public;
grant execute on function public.people_set_guardian_link_flags(uuid, uuid, boolean, boolean, boolean, boolean) to authenticated;

-- Convenience: create a new guardian AND link to a student in one call.
create or replace function public.people_create_and_link_guardian(
  p_student_id       uuid,
  p_guardian_payload jsonb,
  p_relationship     text,
  p_is_primary       boolean,
  p_is_emergency     boolean,
  p_can_pickup       boolean,
  p_has_custody      boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guardian_id uuid;
begin
  if not public.has_permission(auth.uid(), 'people.guardian.create') then
    raise exception 'Missing people.guardian.create' using errcode = '42501';
  end if;
  if not public.has_permission(auth.uid(), 'people.guardian.link') then
    raise exception 'Missing people.guardian.link' using errcode = '42501';
  end if;

  v_guardian_id := public.people_create_guardian(p_guardian_payload);
  perform public.people_link_guardian(
    p_student_id, v_guardian_id, p_relationship,
    p_is_primary, p_is_emergency, p_can_pickup, p_has_custody, null
  );
  return v_guardian_id;
end;
$$;

revoke all on function public.people_create_and_link_guardian(uuid, jsonb, text, boolean, boolean, boolean, boolean) from public;
grant execute on function public.people_create_and_link_guardian(uuid, jsonb, text, boolean, boolean, boolean, boolean) to authenticated;

-- =============================================================================
-- 6. Reads for student/guardian detail pages
-- =============================================================================

create or replace function public.people_list_student_guardians(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'people.student.read')
     and not public.has_permission(v_actor, 'people.guardian.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'link_id', sg.id,
      'guardian_id', g.id,
      'guardian_full_name', g.full_name,
      'guardian_primary_phone', g.primary_phone,
      'guardian_secondary_phone', g.secondary_phone,
      'guardian_email', g.email,
      'relationship', sg.relationship,
      'is_primary', sg.is_primary,
      'is_emergency', sg.is_emergency,
      'can_pickup', sg.can_pickup,
      'has_custody', sg.has_custody,
      'notes', sg.notes,
      'linked_at', sg.created_at
    ) order by sg.is_primary desc, g.full_name)
    from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id and g.deleted_at is null
    where sg.student_id = p_student_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_student_guardians(uuid) from public;
grant execute on function public.people_list_student_guardians(uuid) to authenticated;

create or replace function public.people_list_student_siblings(p_student_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'people.student.read') then
    raise exception 'Missing people.student.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'student_id', s.id,
      'full_name', s.full_name,
      'admission_number', s.admission_number,
      'status', s.status,
      'grade_name', gr.name,
      'stream_name', str.name,
      'photo_url', s.photo_url,
      'shared_guardians',
        (select count(distinct sg2.guardian_id)
         from public.student_guardians sg2
         where sg2.student_id = s.id
           and sg2.guardian_id in (
             select guardian_id from public.student_guardians where student_id = p_student_id
           ))
    ) order by s.full_name)
    from public.students s
    left join public.academic_streams str on str.id = s.current_stream_id
    left join public.academic_grades gr on gr.id = str.grade_id
    where s.id <> p_student_id
      and exists (
        select 1 from public.student_guardians sg
        where sg.student_id = s.id
          and sg.guardian_id in (
            select guardian_id from public.student_guardians where student_id = p_student_id
          )
      )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.people_list_student_siblings(uuid) from public;
grant execute on function public.people_list_student_siblings(uuid) to authenticated;

-- =============================================================================
-- 7. Realtime publication
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'guardians'
  ) then
    alter publication supabase_realtime add table public.guardians;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'student_guardians'
  ) then
    alter publication supabase_realtime add table public.student_guardians;
  end if;
end $$;