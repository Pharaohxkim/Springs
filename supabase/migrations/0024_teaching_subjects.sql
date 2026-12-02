-- 0024_teaching_subjects.sql — Domain 3 Part 3.1: Subjects
-- Owner: Domain 3 freeze contract
-- Depends on: 0001–0023.
--
-- Adds:
--   • 4 new permissions (2 for subjects, 2 reserved for 3.2)
--   • public.subjects (with color for timetable cells)
--   • public.subject_grades (grade × subject assignment with period target)
--   • Seed: 15 subjects + grade-band curriculum assignments
--   • 11 RPCs (all guarded, audited where mutating)
--   • pg_notify channel: teaching_events (D-56)

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.academic_grades') is null then
    raise exception 'Domain 1 missing: academic_grades';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'identity_get_my_scope') then
    raise exception 'Phase N missing: identity_get_my_scope';
  end if;
end $$;

-- =============================================================================
-- 1. Permissions
-- =============================================================================

insert into public.permissions (code, domain, scope_kind, description) values
  ('teaching.subject.update',        'teaching', 'global', 'Update a subject'),
  ('teaching.subject.deactivate',    'teaching', 'global', 'Deactivate a subject'),
  ('teaching.allocation.substitute', 'teaching', 'global', 'Assign a substitute teacher'),
  ('teaching.workload.read_all',     'teaching', 'global', 'Read any teacher''s workload')
on conflict (code) do nothing;

-- Principal: all 4
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'principal'
  and p.code in (
    'teaching.subject.update','teaching.subject.deactivate',
    'teaching.allocation.substitute','teaching.workload.read_all'
  )
on conflict do nothing;

-- Deputy: only allocation.substitute (three of the four are managerial,
-- deputy already has all teaching.*.read from the seed)
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'deputy'
  and p.code = 'teaching.allocation.substitute'
on conflict do nothing;

-- =============================================================================
-- 2. Tables
-- =============================================================================

create table if not exists public.subjects (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null default public.ssa_school_id(),
  code          text not null,
  name          text not null,
  description   text,
  color         text not null default '#4A6FA5',
  is_academic   boolean not null default true,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint subjects_code_check check (length(trim(code)) between 1 and 16),
  constraint subjects_name_check check (length(trim(name)) between 1 and 120)
);

create unique index if not exists subjects_code_uniq
  on public.subjects (school_id, upper(code));
create unique index if not exists subjects_name_uniq
  on public.subjects (school_id, lower(name));
create index if not exists subjects_active_idx
  on public.subjects (school_id, is_active);

create trigger subjects_touch
  before update on public.subjects
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.subject_grades (
  id                        uuid primary key default gen_random_uuid(),
  school_id                 uuid not null default public.ssa_school_id(),
  subject_id                uuid not null references public.subjects(id) on delete cascade,
  grade_id                  uuid not null references public.academic_grades(id) on delete cascade,
  periods_per_week_suggested smallint not null default 3
                            check (periods_per_week_suggested between 1 and 30),
  is_optional               boolean not null default false,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create unique index if not exists subject_grades_uniq
  on public.subject_grades (subject_id, grade_id);
create index if not exists subject_grades_grade_idx
  on public.subject_grades (grade_id);

create trigger subject_grades_touch
  before update on public.subject_grades
  for each row execute function public.fn_touch_updated_at();

-- =============================================================================
-- 3. RLS
-- =============================================================================

alter table public.subjects enable row level security;
create policy subjects_read on public.subjects
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.subject.read'))
  );

alter table public.subject_grades enable row level security;
create policy subject_grades_read on public.subject_grades
  for select using (
    (select public.has_permission((select auth.uid()), 'teaching.subject.read'))
  );

-- =============================================================================
-- 4. Seed: subjects
-- =============================================================================

insert into public.subjects (code, name, description, color, is_academic) values
  ('ENG', 'English',
   'Reading, writing, listening, and speaking in English',
   '#4A6FA5', true),
  ('KIS', 'Kiswahili',
   'Lugha ya Kiswahili — kusoma, kuandika, kusikiliza, kuzungumza',
   '#5C9E8F', true),
  ('MAT', 'Mathematics',
   'Number, measurement, geometry, data',
   '#A0563C', true),
  ('SCI', 'Science',
   'Science and technology — integrated for Grades 4–9',
   '#3E7B5C', true),
  ('SST', 'Social Studies',
   'Citizenship, geography, history',
   '#7A5AA0', true),
  ('CRE', 'Christian Religious Education',
   'Christian values, scripture, and ethics',
   '#B5833E', true),
  ('IRE', 'Islamic Religious Education',
   'Islamic values, scripture, and ethics',
   '#8B5A8B', true),
  ('CRA', 'Creative Arts',
   'Music, art, craft, and drama',
   '#9E5B6E', true),
  ('PE',  'Physical Education',
   'Sports, games, health, and fitness',
   '#6B8B5C', false),
  ('AGR', 'Agriculture',
   'Crop farming, animal husbandry, and food production',
   '#7C6A3F', true),
  ('BIZ', 'Business Studies',
   'Business, entrepreneurship, and financial literacy',
   '#4B7A9E', true),
  ('PTS', 'Pre-Technical Studies',
   'Basic technical and vocational skills',
   '#5A7B9E', true),
  ('ENV', 'Environmental Activities',
   'The environment, community, and conservation',
   '#5C8A5C', true),
  ('HYG', 'Hygiene and Nutrition',
   'Personal hygiene, nutrition, and health',
   '#B07A5A', true),
  ('LAN', 'Language Activities',
   'Foundational language — listening, speaking, pre-reading, pre-writing',
   '#6F6FA5', true)
on conflict (school_id, upper(code)) do nothing;

-- =============================================================================
-- 5. Seed: grade-subject assignments (per CBC band)
-- =============================================================================

do $$
declare
  v_grades      record;
  v_map         jsonb := jsonb_build_object(
    'Playgroup',      jsonb_build_array(
      jsonb_build_object('code','LAN','periods',5),
      jsonb_build_object('code','MAT','periods',5),
      jsonb_build_object('code','ENV','periods',4),
      jsonb_build_object('code','CRA','periods',4),
      jsonb_build_object('code','PE','periods',3),
      jsonb_build_object('code','CRE','periods',2)
    ),
    'Pre-Primary 1',  jsonb_build_array(
      jsonb_build_object('code','LAN','periods',5),
      jsonb_build_object('code','MAT','periods',5),
      jsonb_build_object('code','ENV','periods',4),
      jsonb_build_object('code','CRA','periods',4),
      jsonb_build_object('code','PE','periods',3),
      jsonb_build_object('code','CRE','periods',2)
    ),
    'Pre-Primary 2',  jsonb_build_array(
      jsonb_build_object('code','LAN','periods',5),
      jsonb_build_object('code','MAT','periods',5),
      jsonb_build_object('code','ENV','periods',4),
      jsonb_build_object('code','CRA','periods',4),
      jsonb_build_object('code','PE','periods',3),
      jsonb_build_object('code','CRE','periods',2)
    ),
    'Grade 1',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',6),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',6),
      jsonb_build_object('code','ENV','periods',3),
      jsonb_build_object('code','HYG','periods',3),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 2',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',6),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',6),
      jsonb_build_object('code','ENV','periods',3),
      jsonb_build_object('code','HYG','periods',3),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 3',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',6),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',6),
      jsonb_build_object('code','ENV','periods',3),
      jsonb_build_object('code','HYG','periods',3),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 4',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',6),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',6),
      jsonb_build_object('code','SCI','periods',4),
      jsonb_build_object('code','SST','periods',3),
      jsonb_build_object('code','AGR','periods',2),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 5',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',6),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',6),
      jsonb_build_object('code','SCI','periods',4),
      jsonb_build_object('code','SST','periods',3),
      jsonb_build_object('code','AGR','periods',2),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 6',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',6),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',6),
      jsonb_build_object('code','SCI','periods',4),
      jsonb_build_object('code','SST','periods',3),
      jsonb_build_object('code','AGR','periods',2),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 7',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',5),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',5),
      jsonb_build_object('code','SCI','periods',5),
      jsonb_build_object('code','SST','periods',4),
      jsonb_build_object('code','PTS','periods',4),
      jsonb_build_object('code','BIZ','periods',4),
      jsonb_build_object('code','AGR','periods',3),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 8',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',5),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',5),
      jsonb_build_object('code','SCI','periods',5),
      jsonb_build_object('code','SST','periods',4),
      jsonb_build_object('code','PTS','periods',4),
      jsonb_build_object('code','BIZ','periods',4),
      jsonb_build_object('code','AGR','periods',3),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    ),
    'Grade 9',        jsonb_build_array(
      jsonb_build_object('code','ENG','periods',5),
      jsonb_build_object('code','KIS','periods',5),
      jsonb_build_object('code','MAT','periods',5),
      jsonb_build_object('code','SCI','periods',5),
      jsonb_build_object('code','SST','periods',4),
      jsonb_build_object('code','PTS','periods',4),
      jsonb_build_object('code','BIZ','periods',4),
      jsonb_build_object('code','AGR','periods',3),
      jsonb_build_object('code','CRA','periods',2),
      jsonb_build_object('code','PE','periods',2),
      jsonb_build_object('code','CRE','periods',3)
    )
  );
  v_subject      record;
  v_assignment   jsonb;
begin
  for v_grades in select id, name from public.academic_grades loop
    for v_assignment in
      select * from jsonb_array_elements(coalesce(v_map->v_grades.name, '[]'::jsonb))
    loop
      select id into v_subject.id
      from public.subjects
      where upper(code) = upper(v_assignment->>'code');

      if v_subject.id is not null then
        insert into public.subject_grades
          (subject_id, grade_id, periods_per_week_suggested)
        values
          (v_subject.id, v_grades.id, (v_assignment->>'periods')::smallint)
        on conflict (subject_id, grade_id) do nothing;
      end if;
    end loop;
  end loop;
end $$;

-- =============================================================================
-- 6. Helpers
-- =============================================================================

create or replace function public.teaching_suggest_subject_color(p_code text)
returns text
language sql
immutable
as $$
  select (array[
    '#4A6FA5','#5C9E8F','#A0563C','#7A5AA0','#3E7B5C','#B5833E',
    '#8B5A8B','#4B7A9E','#7C6A3F','#9E5B6E','#5A7B9E','#6B8B5C'
  ])[1 + (abs(hashtext(upper(coalesce(p_code,'')))) % 12)];
$$;

revoke all on function public.teaching_suggest_subject_color(text) from public;
grant execute on function public.teaching_suggest_subject_color(text) to authenticated;

-- =============================================================================
-- 7. RPCs — Reads
-- =============================================================================

create or replace function public.teaching_list_subjects(
  p_search             text    default null,
  p_grade_id           uuid    default null,
  p_academic_only      boolean default null,
  p_include_inactive   boolean default false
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
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'code', s.code,
      'name', s.name,
      'description', s.description,
      'color', s.color,
      'is_academic', s.is_academic,
      'is_active', s.is_active,
      'grades_count',
        (select count(*) from public.subject_grades sg where sg.subject_id = s.id),
      'created_at', s.created_at
    ) order by s.name)
    from public.subjects s
    where
      (p_include_inactive or s.is_active = true)
      and (p_academic_only is null or s.is_academic = p_academic_only)
      and (p_search is null or p_search = ''
        or s.name ilike '%' || p_search || '%'
        or s.code ilike '%' || p_search || '%')
      and (p_grade_id is null or exists (
        select 1 from public.subject_grades sg
        where sg.subject_id = s.id and sg.grade_id = p_grade_id
      ))
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_list_subjects(text, uuid, boolean, boolean) from public;
grant execute on function public.teaching_list_subjects(text, uuid, boolean, boolean) to authenticated;

create or replace function public.teaching_get_subject(p_subject_id uuid)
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
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', s.id,
    'code', s.code,
    'name', s.name,
    'description', s.description,
    'color', s.color,
    'is_academic', s.is_academic,
    'is_active', s.is_active,
    'created_at', s.created_at,
    'updated_at', s.updated_at,
    'grade_assignments', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'id', sg.id,
        'grade_id', sg.grade_id,
        'grade_name', g.name,
        'grade_sequence', g.sequence,
        'periods_per_week_suggested', sg.periods_per_week_suggested,
        'is_optional', sg.is_optional
      ) order by g.sequence)
      from public.subject_grades sg
      join public.academic_grades g on g.id = sg.grade_id
      where sg.subject_id = s.id),
      '[]'::jsonb
    )
  )
  into v_out
  from public.subjects s
  where s.id = p_subject_id;

  if v_out is null then
    raise exception 'Subject not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.teaching_get_subject(uuid) from public;
grant execute on function public.teaching_get_subject(uuid) to authenticated;

create or replace function public.teaching_list_grade_subject_matrix()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'grades', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'sequence', g.sequence
      ) order by g.sequence)
      from public.academic_grades g
      where g.is_active = true
    ), '[]'::jsonb),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'code', s.code, 'name', s.name,
        'color', s.color, 'is_academic', s.is_academic
      ) order by s.name)
      from public.subjects s
      where s.is_active = true
    ), '[]'::jsonb),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject_id', sg.subject_id,
        'grade_id', sg.grade_id,
        'periods_per_week_suggested', sg.periods_per_week_suggested,
        'is_optional', sg.is_optional
      ))
      from public.subject_grades sg
      join public.subjects s on s.id = sg.subject_id and s.is_active = true
      join public.academic_grades g on g.id = sg.grade_id and g.is_active = true
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.teaching_list_grade_subject_matrix() from public;
grant execute on function public.teaching_list_grade_subject_matrix() to authenticated;

create or replace function public.teaching_get_curriculum_for_stream(p_stream_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_grade_id uuid;
begin
  if not public.has_permission(v_actor, 'teaching.subject.read') then
    raise exception 'Missing teaching.subject.read' using errcode = '42501';
  end if;

  select grade_id into v_grade_id from public.academic_streams where id = p_stream_id;
  if v_grade_id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'subject_id', s.id,
      'code', s.code,
      'name', s.name,
      'color', s.color,
      'is_academic', s.is_academic,
      'periods_per_week_suggested', sg.periods_per_week_suggested,
      'is_optional', sg.is_optional
    ) order by s.name)
    from public.subject_grades sg
    join public.subjects s on s.id = sg.subject_id
    where sg.grade_id = v_grade_id and s.is_active = true
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.teaching_get_curriculum_for_stream(uuid) from public;
grant execute on function public.teaching_get_curriculum_for_stream(uuid) to authenticated;

-- =============================================================================
-- 8. RPCs — Writes
-- =============================================================================

create or replace function public.teaching_create_subject(
  p_code         text,
  p_name         text,
  p_description  text default null,
  p_color        text default null,
  p_is_academic  boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
  v_code  text := upper(trim(coalesce(p_code,'')));
  v_name  text := trim(coalesce(p_name,''));
begin
  if not public.has_permission(v_actor, 'teaching.subject.create') then
    raise exception 'Missing teaching.subject.create' using errcode = '42501';
  end if;
  if length(v_code) < 1 or length(v_code) > 16 then
    raise exception 'Code must be 1–16 characters' using errcode = '22023';
  end if;
  if length(v_name) < 1 or length(v_name) > 120 then
    raise exception 'Name must be 1–120 characters' using errcode = '22023';
  end if;

  insert into public.subjects (code, name, description, color, is_academic)
  values (
    v_code, v_name, nullif(p_description,''),
    coalesce(nullif(p_color,''), public.teaching_suggest_subject_color(v_code)),
    coalesce(p_is_academic, true)
  )
  returning id into v_id;

  perform public.fn_permission_audit(
    'teaching.subject.created', v_actor, null, 'subject:' || v_id::text,
    jsonb_build_object('code', v_code, 'name', v_name)
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind','subject.created','subject_id',v_id)::text
  );

  return v_id;
end;
$$;

revoke all on function public.teaching_create_subject(text, text, text, text, boolean) from public;
grant execute on function public.teaching_create_subject(text, text, text, text, boolean) to authenticated;

create or replace function public.teaching_update_subject(
  p_subject_id uuid,
  p_patch      jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.subject.update') then
    raise exception 'Missing teaching.subject.update' using errcode = '42501';
  end if;
  if not exists (select 1 from public.subjects where id = p_subject_id) then
    raise exception 'Subject not found' using errcode = '02000';
  end if;

  update public.subjects set
    name         = coalesce(nullif(trim(p_patch->>'name'),''), name),
    description  = case when p_patch ? 'description'
                      then nullif(p_patch->>'description','') else description end,
    color        = coalesce(nullif(p_patch->>'color',''), color),
    is_academic  = coalesce((p_patch->>'is_academic')::boolean, is_academic)
  where id = p_subject_id;

  perform public.fn_permission_audit(
    'teaching.subject.updated', v_actor, null, 'subject:' || p_subject_id::text,
    jsonb_build_object('patch_keys', (select jsonb_agg(k) from jsonb_object_keys(p_patch) k))
  );

  perform pg_notify(
    'teaching_events',
    jsonb_build_object('kind','subject.updated','subject_id',p_subject_id)::text
  );
end;
$$;

revoke all on function public.teaching_update_subject(uuid, jsonb) from public;
grant execute on function public.teaching_update_subject(uuid, jsonb) to authenticated;

create or replace function public.teaching_set_subject_active(
  p_subject_id uuid,
  p_is_active  boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.subject.deactivate') then
    raise exception 'Missing teaching.subject.deactivate' using errcode = '42501';
  end if;

  update public.subjects set is_active = p_is_active where id = p_subject_id;

  perform public.fn_permission_audit(
    'teaching.subject.toggled', v_actor, null, 'subject:' || p_subject_id::text,
    jsonb_build_object('is_active', p_is_active)
  );
end;
$$;

revoke all on function public.teaching_set_subject_active(uuid, boolean) from public;
grant execute on function public.teaching_set_subject_active(uuid, boolean) to authenticated;

create or replace function public.teaching_set_subject_grade(
  p_subject_id            uuid,
  p_grade_id              uuid,
  p_is_assigned           boolean,
  p_periods_per_week      smallint default null,
  p_is_optional           boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'teaching.subject.update') then
    raise exception 'Missing teaching.subject.update' using errcode = '42501';
  end if;

  if not p_is_assigned then
    delete from public.subject_grades
    where subject_id = p_subject_id and grade_id = p_grade_id;

    perform public.fn_permission_audit(
      'teaching.subject.unassigned', v_actor, null, 'subject:' || p_subject_id::text,
      jsonb_build_object('grade_id', p_grade_id)
    );
    return;
  end if;

  insert into public.subject_grades
    (subject_id, grade_id, periods_per_week_suggested, is_optional)
  values (
    p_subject_id, p_grade_id,
    coalesce(p_periods_per_week, 3),
    coalesce(p_is_optional, false)
  )
  on conflict (subject_id, grade_id) do update set
    periods_per_week_suggested = coalesce(p_periods_per_week,
      public.subject_grades.periods_per_week_suggested),
    is_optional = coalesce(p_is_optional, public.subject_grades.is_optional);

  perform public.fn_permission_audit(
    'teaching.subject.assigned', v_actor, null, 'subject:' || p_subject_id::text,
    jsonb_build_object(
      'grade_id', p_grade_id,
      'periods', p_periods_per_week,
      'is_optional', p_is_optional
    )
  );
end;
$$;

revoke all on function public.teaching_set_subject_grade(uuid, uuid, boolean, smallint, boolean) from public;
grant execute on function public.teaching_set_subject_grade(uuid, uuid, boolean, smallint, boolean) to authenticated;

create or replace function public.teaching_copy_grade_subjects(
  p_from_grade_id uuid,
  p_to_grade_id   uuid,
  p_merge         boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_copied   int := 0;
begin
  if not public.has_permission(v_actor, 'teaching.subject.update') then
    raise exception 'Missing teaching.subject.update' using errcode = '42501';
  end if;
  if p_from_grade_id = p_to_grade_id then
    raise exception 'Source and target grades must differ' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.academic_grades where id = p_from_grade_id
  ) then
    raise exception 'Source grade not found' using errcode = '02000';
  end if;
  if not exists (
    select 1 from public.academic_grades where id = p_to_grade_id
  ) then
    raise exception 'Target grade not found' using errcode = '02000';
  end if;

  if not p_merge then
    delete from public.subject_grades where grade_id = p_to_grade_id;
  end if;

  insert into public.subject_grades
    (subject_id, grade_id, periods_per_week_suggested, is_optional)
  select sg.subject_id, p_to_grade_id, sg.periods_per_week_suggested, sg.is_optional
  from public.subject_grades sg
  where sg.grade_id = p_from_grade_id
  on conflict (subject_id, grade_id) do update set
    periods_per_week_suggested = excluded.periods_per_week_suggested,
    is_optional = excluded.is_optional;

  get diagnostics v_copied = row_count;

  perform public.fn_permission_audit(
    'teaching.subjects.copied', v_actor, null,
    format('grades:%s→%s', p_from_grade_id, p_to_grade_id),
    jsonb_build_object('copied', v_copied, 'merge', p_merge)
  );

  return jsonb_build_object('copied', v_copied);
end;
$$;

revoke all on function public.teaching_copy_grade_subjects(uuid, uuid, boolean) from public;
grant execute on function public.teaching_copy_grade_subjects(uuid, uuid, boolean) to authenticated;

-- =============================================================================
-- 9. Realtime
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'subjects'
  ) then
    alter publication supabase_realtime add table public.subjects;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'subject_grades'
  ) then
    alter publication supabase_realtime add table public.subject_grades;
  end if;
end $$;