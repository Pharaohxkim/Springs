-- 0014_academic.sql — Domain 1: Academic Structure & Calendar
-- Owner: Domain 1 freeze contract
-- Depends on: 0001–0013.
-- Adds no permissions to the catalog. Uses the seeded set from 0004:
--   academic.year.read/manage, academic.term.read/manage/close,
--   academic.grade.read, academic.stream.read/manage,
--   academic.calendar.read/manage, academic.promotion.plan/execute
--
-- Foundation facts used:
--   • has_permission, fn_permission_audit, ssa_school_id, fn_touch_updated_at
--   • emit_notification(p_target_user_id, p_kind, p_title, p_body, p_payload, p_action_url)
--   • auth.users, user_roles, roles, permission_audit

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
    where n.nspname = 'public' and p.proname = 'emit_notification') then
    raise exception 'Foundation missing: public.emit_notification()';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ssa_school_id') then
    raise exception 'Foundation missing: public.ssa_school_id()';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'fn_touch_updated_at') then
    raise exception 'Foundation missing: public.fn_touch_updated_at()';
  end if;
end $$;

-- =============================================================================
-- 1. Tables
-- =============================================================================

create table if not exists public.academic_years (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  name        text not null,
  start_date  date not null,
  end_date    date not null,
  is_current  boolean not null default false,
  locked_at   timestamptz,
  locked_by   uuid references auth.users(id) on delete set null,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint academic_years_dates_check check (start_date <= end_date)
);

create unique index if not exists academic_years_name_uniq
  on public.academic_years (school_id, name);
create unique index if not exists academic_years_current_uniq
  on public.academic_years (school_id) where is_current = true;

create trigger academic_years_touch
  before update on public.academic_years
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.academic_grades (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null default public.ssa_school_id(),
  name       text not null,
  sequence   smallint not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_grades_sequence_check check (sequence > 0)
);

create unique index if not exists academic_grades_name_uniq
  on public.academic_grades (school_id, name);
create unique index if not exists academic_grades_sequence_uniq
  on public.academic_grades (school_id, sequence);

create trigger academic_grades_touch
  before update on public.academic_grades
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.academic_terms (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  year_id      uuid not null references public.academic_years(id) on delete restrict,
  name         text not null,
  sequence     smallint not null,
  start_date   date not null,
  end_date     date not null,
  is_current   boolean not null default false,
  closed_at    timestamptz,
  closed_by    uuid references auth.users(id) on delete set null,
  reopened_at  timestamptz,
  reopened_by  uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint academic_terms_dates_check check (start_date <= end_date),
  constraint academic_terms_sequence_check check (sequence > 0),
  constraint academic_terms_current_open_check
    check (is_current = false or closed_at is null)
);

create unique index if not exists academic_terms_year_seq_uniq
  on public.academic_terms (year_id, sequence);
create unique index if not exists academic_terms_year_name_uniq
  on public.academic_terms (year_id, name);
create unique index if not exists academic_terms_current_uniq
  on public.academic_terms (school_id) where is_current = true;

create trigger academic_terms_touch
  before update on public.academic_terms
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.academic_streams (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null default public.ssa_school_id(),
  year_id          uuid not null references public.academic_years(id) on delete restrict,
  grade_id         uuid not null references public.academic_grades(id) on delete restrict,
  name             text not null,
  capacity         smallint,
  class_teacher_id uuid references auth.users(id) on delete set null,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint academic_streams_capacity_check check (capacity is null or capacity > 0)
);

create unique index if not exists academic_streams_year_grade_name_uniq
  on public.academic_streams (year_id, grade_id, name);
create index if not exists academic_streams_year_idx
  on public.academic_streams (year_id, is_active);
create index if not exists academic_streams_class_teacher_idx
  on public.academic_streams (class_teacher_id)
  where class_teacher_id is not null;

create trigger academic_streams_touch
  before update on public.academic_streams
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.academic_calendar_event_types (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null default public.ssa_school_id(),
  code       text not null,
  label      text not null,
  is_system  boolean not null default false,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists academic_calendar_event_types_code_uniq
  on public.academic_calendar_event_types (school_id, code);

create table if not exists public.academic_calendar_events (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null default public.ssa_school_id(),
  year_id        uuid not null references public.academic_years(id) on delete restrict,
  event_type_id  uuid not null references public.academic_calendar_event_types(id) on delete restrict,
  title          text not null,
  description    text,
  start_date     date not null,
  end_date       date not null,
  all_day        boolean not null default true,
  start_time     time,
  end_time       time,
  grade_id       uuid references public.academic_grades(id) on delete set null,
  stream_id      uuid references public.academic_streams(id) on delete set null,
  visibility     text not null default 'all'
                 check (visibility in ('all', 'staff', 'admin')),
  created_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint academic_calendar_events_dates_check check (start_date <= end_date),
  constraint academic_calendar_events_times_check check (
    all_day = true
    or (start_time is not null and end_time is not null and start_time <= end_time)
  )
);

create index if not exists academic_calendar_events_year_range_idx
  on public.academic_calendar_events (year_id, start_date, end_date);
create index if not exists academic_calendar_events_grade_idx
  on public.academic_calendar_events (grade_id) where grade_id is not null;
create index if not exists academic_calendar_events_stream_idx
  on public.academic_calendar_events (stream_id) where stream_id is not null;

create trigger academic_calendar_events_touch
  before update on public.academic_calendar_events
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.academic_school_day_overrides (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null default public.ssa_school_id(),
  date           date not null,
  is_school_day  boolean not null,
  reason         text,
  created_by     uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now()
);

create unique index if not exists academic_school_day_overrides_date_uniq
  on public.academic_school_day_overrides (school_id, date);

create table if not exists public.academic_term_readiness_checks (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null default public.ssa_school_id(),
  phase          text not null check (phase in ('close', 'open')),
  code           text not null,
  label          text not null,
  description    text,
  severity       text not null check (severity in ('blocking', 'warning')),
  evaluator_rpc  text not null,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

create unique index if not exists academic_term_readiness_checks_uniq
  on public.academic_term_readiness_checks (school_id, phase, code);

create table if not exists public.academic_promotion_log (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null default public.ssa_school_id(),
  from_year_id    uuid not null references public.academic_years(id) on delete restrict,
  to_year_id      uuid not null references public.academic_years(id) on delete restrict,
  from_stream_id  uuid references public.academic_streams(id) on delete set null,
  to_stream_id    uuid references public.academic_streams(id) on delete set null,
  student_id      uuid not null,   -- NO FK in v1.0; Domain 2 adds it (D-01/D-39)
  status          text not null default 'planned'
                  check (status in ('planned', 'executed', 'reversed')),
  notes           text,
  planned_at      timestamptz,
  executed_at     timestamptz,
  executed_by     uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint academic_promotion_log_year_diff_check
    check (from_year_id <> to_year_id)
);

create index if not exists academic_promotion_log_from_year_idx
  on public.academic_promotion_log (from_year_id, to_year_id);
create index if not exists academic_promotion_log_student_idx
  on public.academic_promotion_log (student_id);

-- =============================================================================
-- 2. RLS — read policies only; writes via RPCs
-- =============================================================================

alter table public.academic_years enable row level security;
create policy academic_years_read on public.academic_years
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.year.read'))
  );

alter table public.academic_grades enable row level security;
create policy academic_grades_read on public.academic_grades
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.grade.read'))
  );

alter table public.academic_terms enable row level security;
create policy academic_terms_read on public.academic_terms
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.term.read'))
  );

alter table public.academic_streams enable row level security;
create policy academic_streams_read on public.academic_streams
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.stream.read'))
  );

alter table public.academic_calendar_event_types enable row level security;
create policy academic_calendar_event_types_read on public.academic_calendar_event_types
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.calendar.read'))
  );

alter table public.academic_calendar_events enable row level security;
create policy academic_calendar_events_read on public.academic_calendar_events
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.calendar.read'))
    and (
      visibility = 'all'
      or (visibility = 'staff' and exists (
        select 1 from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = (select auth.uid())
          and ur.revoked_at is null
          and r.code in (
            'super_admin','principal','deputy','bursar',
            'class_teacher','subject_teacher','staff'
          )
      ))
      or (visibility = 'admin' and exists (
        select 1 from public.user_roles ur
        join public.roles r on r.id = ur.role_id
        where ur.user_id = (select auth.uid())
          and ur.revoked_at is null
          and r.code in ('super_admin','principal','deputy')
      ))
    )
  );

alter table public.academic_school_day_overrides enable row level security;
create policy academic_school_day_overrides_read on public.academic_school_day_overrides
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.calendar.read'))
  );

alter table public.academic_term_readiness_checks enable row level security;
create policy academic_term_readiness_checks_read on public.academic_term_readiness_checks
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.term.read'))
  );

alter table public.academic_promotion_log enable row level security;
create policy academic_promotion_log_read on public.academic_promotion_log
  for select using (
    (select public.has_permission((select auth.uid()), 'academic.promotion.plan'))
    or (select public.has_permission((select auth.uid()), 'academic.promotion.execute'))
  );

-- =============================================================================
-- 3. Seed: 12 grades, 10 event types
-- =============================================================================

insert into public.academic_grades (name, sequence) values
  ('Playgroup',     1),
  ('Pre-Primary 1', 2),
  ('Pre-Primary 2', 3),
  ('Grade 1',       4),
  ('Grade 2',       5),
  ('Grade 3',       6),
  ('Grade 4',       7),
  ('Grade 5',       8),
  ('Grade 6',       9),
  ('Grade 7',      10),
  ('Grade 8',      11),
  ('Grade 9',      12)
on conflict (school_id, sequence) do nothing;

insert into public.academic_calendar_event_types (code, label, is_system) values
  ('public_holiday', 'Public holiday',  true),
  ('school_holiday', 'School holiday',  true),
  ('exam_period',    'Exam period',     true),
  ('sports_day',     'Sports day',      true),
  ('parents_meeting','Parents'' meeting',true),
  ('staff_meeting',  'Staff meeting',   true),
  ('cultural_day',   'Cultural day',    true),
  ('closing_day',    'Closing day',     true),
  ('opening_day',    'Opening day',     true),
  ('other',          'Other',           true)
on conflict (school_id, code) do nothing;

-- =============================================================================
-- 4. Helper functions
-- =============================================================================

-- 4.1 Excel-style column names: 0 → A, 25 → Z, 26 → AA, 27 → AB...
create or replace function public.academic_excel_column(p_index int)
returns text
language plpgsql
immutable
as $$
declare
  v_n int := p_index;
  v_result text := '';
begin
  if p_index < 0 then
    raise exception 'Index must be non-negative';
  end if;
  loop
    v_result := chr(65 + (v_n % 26)) || v_result;
    v_n := v_n / 26 - 1;
    exit when v_n < 0;
  end loop;
  return v_result;
end;
$$;

-- 4.2 is a given date a school day?
-- Logic:
--   1. If an override exists for this date, return its is_school_day
--   2. If a public/school holiday or closing_day event covers this date, false
--   3. Otherwise, weekday (Mon-Fri) → true; weekend → false
create or replace function public.academic_is_school_day(p_date date)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_override boolean;
  v_holiday  boolean;
begin
  select is_school_day into v_override
  from public.academic_school_day_overrides
  where date = p_date
    and school_id = (select public.ssa_school_id())
  limit 1;

  if v_override is not null then
    return v_override;
  end if;

  select exists (
    select 1
    from public.academic_calendar_events e
    join public.academic_calendar_event_types t on t.id = e.event_type_id
    where p_date between e.start_date and e.end_date
      and t.code in ('public_holiday','school_holiday','closing_day')
      and e.grade_id is null
      and e.stream_id is null
  ) into v_holiday;

  if v_holiday then
    return false;
  end if;

  return extract(isodow from p_date) between 1 and 5;
end;
$$;

-- 4.3 is a given date an exam period for a given stream?
-- Checks school-wide + grade-scoped + stream-scoped exam_period events in
-- the stream's year. This is the D-36 helper Domain 5 will call.
create or replace function public.is_exam_period(p_stream_id uuid, p_date date)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year_id  uuid;
  v_grade_id uuid;
begin
  select year_id, grade_id into v_year_id, v_grade_id
  from public.academic_streams where id = p_stream_id;

  if v_year_id is null then
    return false;
  end if;

  return exists (
    select 1
    from public.academic_calendar_events e
    join public.academic_calendar_event_types t on t.id = e.event_type_id
    where t.code = 'exam_period'
      and e.year_id = v_year_id
      and p_date between e.start_date and e.end_date
      and (
        (e.grade_id is null and e.stream_id is null)
        or (e.stream_id is null and e.grade_id = v_grade_id)
        or (e.stream_id = p_stream_id)
      )
  );
end;
$$;

revoke all on function public.is_exam_period(uuid, date) from public;
grant execute on function public.is_exam_period(uuid, date) to authenticated;

revoke all on function public.academic_is_school_day(date) from public;
grant execute on function public.academic_is_school_day(date) to authenticated;

-- 4.4 Evaluator: all active streams in the term's year have a class teacher.
-- Registered as a default open-phase blocking check.
create or replace function public.academic_eval_check_class_teachers(p_term_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year_id  uuid;
  v_total    int;
  v_missing  int;
  v_list     jsonb;
begin
  select year_id into v_year_id from public.academic_terms where id = p_term_id;
  if v_year_id is null then
    return jsonb_build_object('ok', false, 'message', 'Term not found', 'details', null);
  end if;

  select count(*) into v_total
  from public.academic_streams
  where year_id = v_year_id and is_active = true;

  if v_total = 0 then
    return jsonb_build_object(
      'ok', false,
      'message', 'No active streams in this term''s year',
      'details', null
    );
  end if;

  select count(*), coalesce(
    jsonb_agg(jsonb_build_object('stream_id', s.id, 'name', s.name)
              order by s.name),
    '[]'::jsonb
  )
  into v_missing, v_list
  from public.academic_streams s
  where s.year_id = v_year_id
    and s.is_active = true
    and s.class_teacher_id is null;

  if v_missing = 0 then
    return jsonb_build_object(
      'ok', true,
      'message', format('All %s active stream(s) have a class teacher', v_total),
      'details', null
    );
  end if;

  return jsonb_build_object(
    'ok', false,
    'message', format('%s of %s active stream(s) lack a class teacher', v_missing, v_total),
    'details', jsonb_build_object('missing', v_list)
  );
end;
$$;

revoke all on function public.academic_eval_check_class_teachers(uuid) from public;
grant execute on function public.academic_eval_check_class_teachers(uuid) to authenticated;

-- 4.5 Evaluate all active readiness checks for a phase.
create or replace function public.academic_evaluate_term_checks(
  p_term_id uuid,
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

  if not public.has_permission(v_actor, 'academic.term.read') then
    raise exception 'Missing academic.term.read' using errcode = '42501';
  end if;

  for v_check in
    select code, label, description, severity, evaluator_rpc
    from public.academic_term_readiness_checks
    where phase = p_phase and is_active = true
      and school_id = (select public.ssa_school_id())
    order by severity desc, code
  loop
    begin
      execute format('select %I($1)', v_check.evaluator_rpc)
        into v_result
        using p_term_id;
    exception when others then
      v_result := jsonb_build_object(
        'ok', false,
        'message', format('Evaluator failed: %s', sqlerrm),
        'details', null
      );
    end;

    if v_result is null then
      v_result := jsonb_build_object('ok', false, 'message', 'Evaluator returned null', 'details', null);
    end if;

    if v_check.severity = 'blocking' and (v_result->>'ok')::boolean = false then
      v_all_pass := false;
    end if;

    v_checks := v_checks || jsonb_build_array(
      jsonb_build_object(
        'code',        v_check.code,
        'label',       v_check.label,
        'description', v_check.description,
        'severity',    v_check.severity,
        'ok',          (v_result->>'ok')::boolean,
        'message',     v_result->>'message',
        'details',     v_result->'details'
      )
    );
  end loop;

  return jsonb_build_object(
    'term_id',          p_term_id,
    'phase',            p_phase,
    'all_blocking_pass', v_all_pass,
    'checks',           v_checks
  );
end;
$$;

revoke all on function public.academic_evaluate_term_checks(uuid, text) from public;
grant execute on function public.academic_evaluate_term_checks(uuid, text) to authenticated;

-- =============================================================================
-- 5. RPCs — Years
-- =============================================================================

create or replace function public.academic_list_years()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.year.read') then
    raise exception 'Missing academic.year.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', y.id,
      'name', y.name,
      'start_date', y.start_date,
      'end_date', y.end_date,
      'is_current', y.is_current,
      'locked_at', y.locked_at,
      'notes', y.notes,
      'term_count',
        (select count(*) from public.academic_terms t where t.year_id = y.id),
      'stream_count',
        (select count(*) from public.academic_streams s
         where s.year_id = y.id and s.is_active = true)
    ) order by y.start_date desc)
    from public.academic_years y
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_list_years() from public;
grant execute on function public.academic_list_years() to authenticated;

create or replace function public.academic_get_year(p_year_id uuid)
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
  if not public.has_permission(v_actor, 'academic.year.read') then
    raise exception 'Missing academic.year.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', y.id,
    'name', y.name,
    'start_date', y.start_date,
    'end_date', y.end_date,
    'is_current', y.is_current,
    'locked_at', y.locked_at,
    'locked_by', y.locked_by,
    'notes', y.notes,
    'created_at', y.created_at,
    'updated_at', y.updated_at,
    'terms', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'name', t.name,
        'sequence', t.sequence,
        'start_date', t.start_date,
        'end_date', t.end_date,
        'is_current', t.is_current,
        'closed_at', t.closed_at,
        'reopened_at', t.reopened_at
      ) order by t.sequence)
      from public.academic_terms t where t.year_id = y.id
    ), '[]'::jsonb)
  )
  into v_out
  from public.academic_years y
  where y.id = p_year_id;

  if v_out is null then
    raise exception 'Year not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.academic_get_year(uuid) from public;
grant execute on function public.academic_get_year(uuid) to authenticated;

create or replace function public.academic_create_year(
  p_name          text,
  p_start_date    date,
  p_end_date      date,
  p_auto_terms    boolean default true,
  p_notes         text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_year_id uuid;
  v_term_names text[] := array['First Term','Second Term','Third Term'];
  v_term_starts date[];
  v_term_ends date[];
  v_term_len int;
  i int;
begin
  if not public.has_permission(v_actor, 'academic.year.manage') then
    raise exception 'Missing academic.year.manage' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Year name required' using errcode = '22023';
  end if;
  if p_start_date is null or p_end_date is null or p_start_date > p_end_date then
    raise exception 'Invalid year dates' using errcode = '22023';
  end if;

  insert into public.academic_years (name, start_date, end_date, notes)
  values (p_name, p_start_date, p_end_date, p_notes)
  returning id into v_year_id;

  if p_auto_terms then
    v_term_len := greatest(1, (p_end_date - p_start_date) / 3);
    v_term_starts := array[
      p_start_date,
      p_start_date + v_term_len,
      p_start_date + 2 * v_term_len
    ];
    v_term_ends := array[
      p_start_date + v_term_len - 1,
      p_start_date + 2 * v_term_len - 1,
      p_end_date
    ];
    for i in 1..3 loop
      insert into public.academic_terms
        (year_id, name, sequence, start_date, end_date)
      values
        (v_year_id, v_term_names[i], i, v_term_starts[i], v_term_ends[i]);
    end loop;
  end if;

  perform public.fn_permission_audit(
    'academic.year.created', v_actor, null, 'year:' || v_year_id::text,
    jsonb_build_object('name', p_name, 'auto_terms', p_auto_terms)
  );

  return v_year_id;
end;
$$;

revoke all on function public.academic_create_year(text, date, date, boolean, text) from public;
grant execute on function public.academic_create_year(text, date, date, boolean, text) to authenticated;

create or replace function public.academic_update_year(
  p_year_id uuid,
  p_patch   jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_row   record;
begin
  if not public.has_permission(v_actor, 'academic.year.manage') then
    raise exception 'Missing academic.year.manage' using errcode = '42501';
  end if;

  select * into v_row from public.academic_years where id = p_year_id;
  if v_row.id is null then
    raise exception 'Year not found' using errcode = '02000';
  end if;
  if v_row.locked_at is not null then
    raise exception 'Year is locked; unlock first' using errcode = '42501';
  end if;

  update public.academic_years set
    name       = case when p_patch ? 'name'       then p_patch->>'name'       else name       end,
    start_date = case when p_patch ? 'start_date' then (p_patch->>'start_date')::date else start_date end,
    end_date   = case when p_patch ? 'end_date'   then (p_patch->>'end_date')::date   else end_date   end,
    notes      = case when p_patch ? 'notes'      then p_patch->>'notes'      else notes      end
  where id = p_year_id;

  perform public.fn_permission_audit(
    'academic.year.updated', v_actor, null, 'year:' || p_year_id::text,
    jsonb_build_object('patch', p_patch)
  );
end;
$$;

revoke all on function public.academic_update_year(uuid, jsonb) from public;
grant execute on function public.academic_update_year(uuid, jsonb) to authenticated;

create or replace function public.academic_set_current_year(p_year_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_prior uuid;
begin
  if not public.has_permission(v_actor, 'academic.year.manage') then
    raise exception 'Missing academic.year.manage' using errcode = '42501';
  end if;

  if not exists (select 1 from public.academic_years where id = p_year_id) then
    raise exception 'Year not found' using errcode = '02000';
  end if;

  select id into v_prior from public.academic_years
  where is_current = true and id <> p_year_id;

  update public.academic_years set is_current = false where is_current = true and id <> p_year_id;
  update public.academic_years set is_current = true  where id = p_year_id;

  perform public.fn_permission_audit(
    'academic.year.set_current', v_actor, null, 'year:' || p_year_id::text,
    jsonb_build_object('prior_year_id', v_prior)
  );
end;
$$;

revoke all on function public.academic_set_current_year(uuid) from public;
grant execute on function public.academic_set_current_year(uuid) to authenticated;

create or replace function public.academic_lock_year(p_year_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.year.manage') then
    raise exception 'Missing academic.year.manage' using errcode = '42501';
  end if;

  update public.academic_years
  set locked_at = now(), locked_by = v_actor
  where id = p_year_id and locked_at is null;

  perform public.fn_permission_audit(
    'academic.year.locked', v_actor, null, 'year:' || p_year_id::text, '{}'::jsonb
  );
end;
$$;

revoke all on function public.academic_lock_year(uuid) from public;
grant execute on function public.academic_lock_year(uuid) to authenticated;

create or replace function public.academic_unlock_year(p_year_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.year.manage') then
    raise exception 'Missing academic.year.manage' using errcode = '42501';
  end if;

  update public.academic_years
  set locked_at = null, locked_by = null
  where id = p_year_id and locked_at is not null;

  perform public.fn_permission_audit(
    'academic.year.unlocked', v_actor, null, 'year:' || p_year_id::text, '{}'::jsonb
  );
end;
$$;

revoke all on function public.academic_unlock_year(uuid) from public;
grant execute on function public.academic_unlock_year(uuid) to authenticated;

-- =============================================================================
-- 6. RPCs — Terms
-- =============================================================================

create or replace function public.academic_list_terms(p_year_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.term.read') then
    raise exception 'Missing academic.term.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id,
      'year_id', t.year_id,
      'name', t.name,
      'sequence', t.sequence,
      'start_date', t.start_date,
      'end_date', t.end_date,
      'is_current', t.is_current,
      'closed_at', t.closed_at,
      'reopened_at', t.reopened_at
    ) order by t.sequence)
    from public.academic_terms t
    where t.year_id = p_year_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_list_terms(uuid) from public;
grant execute on function public.academic_list_terms(uuid) to authenticated;

create or replace function public.academic_get_term(p_term_id uuid)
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
  if not public.has_permission(v_actor, 'academic.term.read') then
    raise exception 'Missing academic.term.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', t.id,
    'year_id', t.year_id,
    'year_name', y.name,
    'year_locked_at', y.locked_at,
    'name', t.name,
    'sequence', t.sequence,
    'start_date', t.start_date,
    'end_date', t.end_date,
    'is_current', t.is_current,
    'closed_at', t.closed_at,
    'closed_by', t.closed_by,
    'reopened_at', t.reopened_at,
    'reopened_by', t.reopened_by,
    'editing_window', case
      when t.closed_at is not null then 'read_only'
      when t.start_date <= current_date then 'end_date_only'
      else 'full'
    end
  )
  into v_out
  from public.academic_terms t
  join public.academic_years y on y.id = t.year_id
  where t.id = p_term_id;

  if v_out is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.academic_get_term(uuid) from public;
grant execute on function public.academic_get_term(uuid) to authenticated;

create or replace function public.academic_create_term(
  p_year_id    uuid,
  p_name       text,
  p_sequence   smallint,
  p_start_date date,
  p_end_date   date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_year  record;
  v_id    uuid;
  v_overlap int;
begin
  if not public.has_permission(v_actor, 'academic.term.manage') then
    raise exception 'Missing academic.term.manage' using errcode = '42501';
  end if;

  select * into v_year from public.academic_years where id = p_year_id;
  if v_year.id is null then
    raise exception 'Year not found' using errcode = '02000';
  end if;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;
  if p_start_date > p_end_date then
    raise exception 'Term dates invalid' using errcode = '22023';
  end if;

  select count(*) into v_overlap
  from public.academic_terms
  where year_id = p_year_id
    and daterange(start_date, end_date, '[]') && daterange(p_start_date, p_end_date, '[]');
  if v_overlap > 0 then
    raise exception 'Term dates overlap with an existing term in this year'
      using errcode = '22023';
  end if;

  insert into public.academic_terms (year_id, name, sequence, start_date, end_date)
  values (p_year_id, p_name, p_sequence, p_start_date, p_end_date)
  returning id into v_id;

  perform public.fn_permission_audit(
    'academic.term.created', v_actor, null, 'term:' || v_id::text,
    jsonb_build_object('name', p_name, 'sequence', p_sequence)
  );
  return v_id;
end;
$$;

revoke all on function public.academic_create_term(uuid, text, smallint, date, date) from public;
grant execute on function public.academic_create_term(uuid, text, smallint, date, date) to authenticated;

create or replace function public.academic_update_term(
  p_term_id uuid,
  p_patch   jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_term    record;
  v_year    record;
  v_new_start date;
  v_new_end   date;
  v_overlap int;
begin
  if not public.has_permission(v_actor, 'academic.term.manage') then
    raise exception 'Missing academic.term.manage' using errcode = '42501';
  end if;

  select * into v_term from public.academic_terms where id = p_term_id;
  if v_term.id is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;
  if v_term.closed_at is not null then
    raise exception 'Term is closed; reopen first' using errcode = '42501';
  end if;

  select * into v_year from public.academic_years where id = v_term.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  -- Editing window: after start_date, only end_date is editable
  if v_term.start_date <= current_date then
    if p_patch ? 'name' or p_patch ? 'sequence' or p_patch ? 'start_date' then
      raise exception 'Term has started; only end_date may be edited'
        using errcode = '42501';
    end if;
  end if;

  v_new_start := coalesce((p_patch->>'start_date')::date, v_term.start_date);
  v_new_end   := coalesce((p_patch->>'end_date')::date,   v_term.end_date);

  if v_new_start > v_new_end then
    raise exception 'Term dates invalid' using errcode = '22023';
  end if;

  if p_patch ? 'start_date' or p_patch ? 'end_date' then
    select count(*) into v_overlap
    from public.academic_terms
    where year_id = v_term.year_id
      and id <> p_term_id
      and daterange(start_date, end_date, '[]')
          && daterange(v_new_start, v_new_end, '[]');
    if v_overlap > 0 then
      raise exception 'Term dates overlap with another term in this year'
        using errcode = '22023';
    end if;
  end if;

  update public.academic_terms set
    name       = case when p_patch ? 'name'       then p_patch->>'name'       else name       end,
    sequence   = case when p_patch ? 'sequence'   then (p_patch->>'sequence')::smallint else sequence end,
    start_date = v_new_start,
    end_date   = v_new_end
  where id = p_term_id;

  perform public.fn_permission_audit(
    'academic.term.updated', v_actor, null, 'term:' || p_term_id::text,
    jsonb_build_object('patch', p_patch)
  );
end;
$$;

revoke all on function public.academic_update_term(uuid, jsonb) from public;
grant execute on function public.academic_update_term(uuid, jsonb) to authenticated;

create or replace function public.academic_set_current_term(p_term_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_term  record;
  v_prior uuid;
  v_eval  jsonb;
begin
  if not public.has_permission(v_actor, 'academic.term.manage') then
    raise exception 'Missing academic.term.manage' using errcode = '42501';
  end if;

  select * into v_term from public.academic_terms where id = p_term_id;
  if v_term.id is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;
  if v_term.closed_at is not null then
    raise exception 'Cannot set a closed term as current' using errcode = '42501';
  end if;

  v_eval := public.academic_evaluate_term_checks(p_term_id, 'open');
  if not (v_eval->>'all_blocking_pass')::boolean then
    raise exception 'Term open readiness failed: %', v_eval::text
      using errcode = '22023';
  end if;

  select id into v_prior from public.academic_terms
  where is_current = true and id <> p_term_id;

  update public.academic_terms set is_current = false where is_current = true and id <> p_term_id;
  update public.academic_terms set is_current = true  where id = p_term_id;

  perform public.fn_permission_audit(
    'academic.term.set_current', v_actor, null, 'term:' || p_term_id::text,
    jsonb_build_object('prior_term_id', v_prior)
  );
end;
$$;

revoke all on function public.academic_set_current_term(uuid) from public;
grant execute on function public.academic_set_current_term(uuid) to authenticated;

create or replace function public.academic_close_term(
  p_term_id uuid,
  p_reason  text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_term     record;
  v_year     record;
  v_eval     jsonb;
  v_staff    uuid;
  v_title    text;
  v_body     text;
begin
  if not public.has_permission(v_actor, 'academic.term.close') then
    raise exception 'Missing academic.term.close' using errcode = '42501';
  end if;

  select * into v_term from public.academic_terms where id = p_term_id;
  if v_term.id is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;
  if v_term.closed_at is not null then
    raise exception 'Term is already closed' using errcode = '42501';
  end if;

  select * into v_year from public.academic_years where id = v_term.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  v_eval := public.academic_evaluate_term_checks(p_term_id, 'close');
  if not (v_eval->>'all_blocking_pass')::boolean then
    raise exception 'Term close readiness failed: %', v_eval::text
      using errcode = '22023';
  end if;

  update public.academic_terms
  set closed_at = now(), closed_by = v_actor,
      is_current = false
  where id = p_term_id;

  perform public.fn_permission_audit(
    'academic.term.closed', v_actor, null, 'term:' || p_term_id::text,
    jsonb_build_object(
      'reason', p_reason,
      'term_name', v_term.name,
      'year_id', v_term.year_id,
      'was_current', v_term.is_current
    )
  );

  v_title := format('%s closed', v_term.name);
  v_body  := format('%s of %s has been closed.', v_term.name, v_year.name);
  for v_staff in
    select distinct ur.user_id
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.revoked_at is null
      and r.code in (
        'super_admin','principal','deputy','bursar',
        'class_teacher','subject_teacher','staff'
      )
  loop
    perform public.emit_notification(
      v_staff,
      'academic.term_closed',
      v_title,
      v_body,
      jsonb_build_object('term_id', p_term_id, 'year_id', v_term.year_id),
      format('/academic/terms/%s', p_term_id)
    );
  end loop;

  perform pg_notify(
    'academic_term_events',
    jsonb_build_object(
      'kind', 'term.closed',
      'term_id', p_term_id,
      'year_id', v_term.year_id
    )::text
  );
end;
$$;

revoke all on function public.academic_close_term(uuid, text) from public;
grant execute on function public.academic_close_term(uuid, text) to authenticated;

create or replace function public.academic_reopen_term(
  p_term_id uuid,
  p_reason  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_term     record;
  v_year     record;
  v_admin    uuid;
  v_title    text;
  v_body     text;
begin
  if not public.has_permission(v_actor, 'academic.term.close') then
    raise exception 'Missing academic.term.close' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
  end if;

  select * into v_term from public.academic_terms where id = p_term_id;
  if v_term.id is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;
  if v_term.closed_at is null then
    raise exception 'Term is not closed' using errcode = '22023';
  end if;

  select * into v_year from public.academic_years where id = v_term.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  update public.academic_terms
  set closed_at = null, closed_by = null,
      reopened_at = now(), reopened_by = v_actor
  where id = p_term_id;

  perform public.fn_permission_audit(
    'academic.term.reopened', v_actor, null, 'term:' || p_term_id::text,
    jsonb_build_object(
      'reason', p_reason,
      'term_name', v_term.name,
      'year_id', v_term.year_id
    )
  );

  v_title := format('%s reopened', v_term.name);
  v_body  := format('%s of %s has been reopened. Reason: %s', v_term.name, v_year.name, p_reason);
  for v_admin in
    select distinct ur.user_id
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.revoked_at is null
      and r.code in ('super_admin','principal','deputy')
  loop
    perform public.emit_notification(
      v_admin,
      'academic.term_reopened',
      v_title,
      v_body,
      jsonb_build_object('term_id', p_term_id, 'year_id', v_term.year_id),
      format('/academic/terms/%s', p_term_id)
    );
  end loop;

  perform pg_notify(
    'academic_term_events',
    jsonb_build_object(
      'kind', 'term.reopened',
      'term_id', p_term_id,
      'year_id', v_term.year_id
    )::text
  );
end;
$$;

revoke all on function public.academic_reopen_term(uuid, text) from public;
grant execute on function public.academic_reopen_term(uuid, text) to authenticated;

create or replace function public.academic_get_current()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'year', case when y.id is null then null else jsonb_build_object(
      'id', y.id, 'name', y.name,
      'start_date', y.start_date, 'end_date', y.end_date,
      'is_current', y.is_current
    ) end,
    'term', case when t.id is null then null else jsonb_build_object(
      'id', t.id, 'name', t.name,
      'sequence', t.sequence,
      'start_date', t.start_date, 'end_date', t.end_date,
      'is_current', t.is_current, 'closed_at', t.closed_at
    ) end
  )
  from (select * from public.academic_years where is_current = true limit 1) y
  full outer join (select * from public.academic_terms where is_current = true limit 1) t on true
  where (select public.has_permission((select auth.uid()), 'academic.term.read'));
$$;

revoke all on function public.academic_get_current() from public;
grant execute on function public.academic_get_current() to authenticated;

-- =============================================================================
-- 7. RPCs — Grades
-- =============================================================================

create or replace function public.academic_list_grades()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'sequence', g.sequence,
    'is_active', g.is_active,
    'stream_count', (
      select count(*) from public.academic_streams s
      where s.grade_id = g.id and s.is_active = true
    )
  ) order by g.sequence), '[]'::jsonb)
  from public.academic_grades g
  where (select public.has_permission((select auth.uid()), 'academic.grade.read'));
$$;

revoke all on function public.academic_list_grades() from public;
grant execute on function public.academic_list_grades() to authenticated;

create or replace function public.academic_toggle_grade_active(
  p_grade_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.stream.manage') then
    raise exception 'Missing academic.stream.manage' using errcode = '42501';
  end if;

  update public.academic_grades set is_active = p_is_active where id = p_grade_id;

  perform public.fn_permission_audit(
    'academic.grade.toggled', v_actor, null, 'grade:' || p_grade_id::text,
    jsonb_build_object('is_active', p_is_active)
  );
end;
$$;

revoke all on function public.academic_toggle_grade_active(uuid, boolean) from public;
grant execute on function public.academic_toggle_grade_active(uuid, boolean) to authenticated;

-- =============================================================================
-- 8. RPCs — Streams
-- =============================================================================

create or replace function public.academic_list_streams(
  p_year_id  uuid default null,
  p_grade_id uuid default null,
  p_active   boolean default true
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
  if not public.has_permission(v_actor, 'academic.stream.read') then
    raise exception 'Missing academic.stream.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'year_id', s.year_id,
      'year_name', y.name,
      'grade_id', s.grade_id,
      'grade_name', g.name,
      'name', s.name,
      'capacity', s.capacity,
      'class_teacher_id', s.class_teacher_id,
      'class_teacher_name', (
        select ip.full_name from public.identity_profiles ip
        where ip.id = s.class_teacher_id
      ),
      'is_active', s.is_active
    ) order by g.sequence, s.name)
    from public.academic_streams s
    join public.academic_years y on y.id = s.year_id
    join public.academic_grades g on g.id = s.grade_id
    where (p_year_id  is null or s.year_id  = p_year_id)
      and (p_grade_id is null or s.grade_id = p_grade_id)
      and (p_active   is null or s.is_active = p_active)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_list_streams(uuid, uuid, boolean) from public;
grant execute on function public.academic_list_streams(uuid, uuid, boolean) to authenticated;

create or replace function public.academic_get_stream(p_stream_id uuid)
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
  if not public.has_permission(v_actor, 'academic.stream.read') then
    raise exception 'Missing academic.stream.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', s.id,
    'year_id', s.year_id,
    'year_name', y.name,
    'grade_id', s.grade_id,
    'grade_name', g.name,
    'name', s.name,
    'capacity', s.capacity,
    'class_teacher_id', s.class_teacher_id,
    'class_teacher_name', (
      select ip.full_name from public.identity_profiles ip
      where ip.id = s.class_teacher_id
    ),
    'is_active', s.is_active,
    'created_at', s.created_at
  )
  into v_out
  from public.academic_streams s
  join public.academic_years y on y.id = s.year_id
  join public.academic_grades g on g.id = s.grade_id
  where s.id = p_stream_id;

  if v_out is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.academic_get_stream(uuid) from public;
grant execute on function public.academic_get_stream(uuid) to authenticated;

create or replace function public.academic_create_stream(
  p_year_id          uuid,
  p_grade_id         uuid,
  p_name             text,
  p_capacity         smallint default null,
  p_class_teacher_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_year  record;
  v_grade record;
  v_id    uuid;
begin
  if not public.has_permission(v_actor, 'academic.stream.manage') then
    raise exception 'Missing academic.stream.manage' using errcode = '42501';
  end if;

  select * into v_year from public.academic_years where id = p_year_id;
  if v_year.id is null then
    raise exception 'Year not found' using errcode = '02000';
  end if;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  select * into v_grade from public.academic_grades where id = p_grade_id;
  if v_grade.id is null then
    raise exception 'Grade not found' using errcode = '02000';
  end if;
  if not v_grade.is_active then
    raise exception 'Grade is inactive' using errcode = '22023';
  end if;

  if p_name is null or length(trim(p_name)) < 1 then
    raise exception 'Stream name required' using errcode = '22023';
  end if;

  insert into public.academic_streams
    (year_id, grade_id, name, capacity, class_teacher_id)
  values
    (p_year_id, p_grade_id, p_name, p_capacity, p_class_teacher_id)
  returning id into v_id;

  perform public.fn_permission_audit(
    'academic.stream.created', v_actor, null, 'stream:' || v_id::text,
    jsonb_build_object('name', p_name, 'grade_id', p_grade_id, 'year_id', p_year_id)
  );

  perform pg_notify(
    'academic_stream_events',
    jsonb_build_object(
      'kind', 'stream.created',
      'stream_id', v_id,
      'year_id', p_year_id,
      'grade_id', p_grade_id
    )::text
  );

  return v_id;
end;
$$;

revoke all on function public.academic_create_stream(uuid, uuid, text, smallint, uuid) from public;
grant execute on function public.academic_create_stream(uuid, uuid, text, smallint, uuid) to authenticated;

create or replace function public.academic_update_stream(
  p_stream_id uuid,
  p_patch     jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_stream      record;
  v_year        record;
  v_old_teacher uuid;
  v_new_teacher uuid;
begin
  if not public.has_permission(v_actor, 'academic.stream.manage') then
    raise exception 'Missing academic.stream.manage' using errcode = '42501';
  end if;

  select * into v_stream from public.academic_streams where id = p_stream_id;
  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  select * into v_year from public.academic_years where id = v_stream.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  v_old_teacher := v_stream.class_teacher_id;
  v_new_teacher := case
    when p_patch ? 'class_teacher_id'
      then nullif(p_patch->>'class_teacher_id','')::uuid
    else v_stream.class_teacher_id
  end;

  update public.academic_streams set
    name             = case when p_patch ? 'name' then p_patch->>'name' else name end,
    capacity         = case when p_patch ? 'capacity'
                            then nullif(p_patch->>'capacity','')::smallint
                            else capacity end,
    class_teacher_id = v_new_teacher
  where id = p_stream_id;

  if v_old_teacher is distinct from v_new_teacher then
    perform public.fn_permission_audit(
      'academic.stream.class_teacher_changed', v_actor, null, 'stream:' || p_stream_id::text,
      jsonb_build_object('old', v_old_teacher, 'new', v_new_teacher)
    );
  end if;

  perform public.fn_permission_audit(
    'academic.stream.updated', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('patch', p_patch)
  );

  perform pg_notify(
    'academic_stream_events',
    jsonb_build_object(
      'kind', 'stream.updated',
      'stream_id', p_stream_id,
      'year_id', v_stream.year_id
    )::text
  );
end;
$$;

revoke all on function public.academic_update_stream(uuid, jsonb) from public;
grant execute on function public.academic_update_stream(uuid, jsonb) to authenticated;

create or replace function public.academic_set_stream_active(
  p_stream_id uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_stream record;
  v_year   record;
begin
  if not public.has_permission(v_actor, 'academic.stream.manage') then
    raise exception 'Missing academic.stream.manage' using errcode = '42501';
  end if;

  select * into v_stream from public.academic_streams where id = p_stream_id;
  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  select * into v_year from public.academic_years where id = v_stream.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  update public.academic_streams set is_active = p_is_active where id = p_stream_id;

  perform public.fn_permission_audit(
    'academic.stream.set_active', v_actor, null, 'stream:' || p_stream_id::text,
    jsonb_build_object('is_active', p_is_active)
  );

  perform pg_notify(
    'academic_stream_events',
    jsonb_build_object(
      'kind', case when p_is_active then 'stream.reactivated' else 'stream.deactivated' end,
      'stream_id', p_stream_id,
      'year_id', v_stream.year_id
    )::text
  );
end;
$$;

revoke all on function public.academic_set_stream_active(uuid, boolean) from public;
grant execute on function public.academic_set_stream_active(uuid, boolean) to authenticated;

create or replace function public.academic_suggest_stream_name(
  p_year_id  uuid,
  p_grade_id uuid
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_grade_name text;
  v_existing   text[];
  v_candidate  text;
  i            int := 0;
begin
  if not public.has_permission(auth.uid(), 'academic.stream.read') then
    raise exception 'Missing academic.stream.read' using errcode = '42501';
  end if;

  select name into v_grade_name from public.academic_grades where id = p_grade_id;
  if v_grade_name is null then
    raise exception 'Grade not found' using errcode = '02000';
  end if;

  select coalesce(array_agg(name), '{}'::text[]) into v_existing
  from public.academic_streams
  where year_id = p_year_id and grade_id = p_grade_id;

  loop
    v_candidate := format('%s · %s', v_grade_name, public.academic_excel_column(i));
    if not (v_candidate = any(v_existing)) then
      return v_candidate;
    end if;
    i := i + 1;
    if i > 200 then
      raise exception 'Cannot suggest stream name (200+ existing)';
    end if;
  end loop;
end;
$$;

revoke all on function public.academic_suggest_stream_name(uuid, uuid) from public;
grant execute on function public.academic_suggest_stream_name(uuid, uuid) to authenticated;

create or replace function public.academic_clone_streams(
  p_from_year_id uuid,
  p_to_year_id   uuid
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_source    record;
  v_inserted  int := 0;
  v_to_locked timestamptz;
begin
  if not public.has_permission(v_actor, 'academic.stream.manage') then
    raise exception 'Missing academic.stream.manage' using errcode = '42501';
  end if;

  select locked_at into v_to_locked from public.academic_years where id = p_to_year_id;
  if v_to_locked is null and not exists (
    select 1 from public.academic_years where id = p_to_year_id
  ) then
    raise exception 'Target year not found' using errcode = '02000';
  end if;
  if v_to_locked is not null then
    raise exception 'Target year is locked' using errcode = '42501';
  end if;

  for v_source in
    select grade_id, name, capacity
    from public.academic_streams
    where year_id = p_from_year_id and is_active = true
  loop
    if not exists (
      select 1 from public.academic_streams
      where year_id = p_to_year_id
        and grade_id = v_source.grade_id
        and name = v_source.name
    ) then
      insert into public.academic_streams (year_id, grade_id, name, capacity)
      values (p_to_year_id, v_source.grade_id, v_source.name, v_source.capacity);
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  perform public.fn_permission_audit(
    'academic.streams.cloned', v_actor, null,
    format('year:%s→%s', p_from_year_id, p_to_year_id),
    jsonb_build_object('inserted', v_inserted)
  );

  return v_inserted;
end;
$$;

revoke all on function public.academic_clone_streams(uuid, uuid) from public;
grant execute on function public.academic_clone_streams(uuid, uuid) to authenticated;

-- =============================================================================
-- 9. RPCs — Calendar
-- =============================================================================

create or replace function public.academic_list_event_types()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'code', t.code, 'label', t.label,
    'is_system', t.is_system, 'is_active', t.is_active
  ) order by t.is_system desc, t.label), '[]'::jsonb)
  from public.academic_calendar_event_types t
  where t.is_active = true
    and (select public.has_permission((select auth.uid()), 'academic.calendar.read'));
$$;

revoke all on function public.academic_list_event_types() from public;
grant execute on function public.academic_list_event_types() to authenticated;

create or replace function public.academic_create_event_type(
  p_code  text,
  p_label text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;
  if p_code is null or length(trim(p_code)) < 2 then
    raise exception 'Code required' using errcode = '22023';
  end if;
  if p_label is null or length(trim(p_label)) < 2 then
    raise exception 'Label required' using errcode = '22023';
  end if;

  insert into public.academic_calendar_event_types (code, label, is_system)
  values (p_code, p_label, false)
  returning id into v_id;

  perform public.fn_permission_audit(
    'academic.event_type.created', v_actor, null, 'event_type:' || p_code,
    jsonb_build_object('label', p_label)
  );
  return v_id;
end;
$$;

revoke all on function public.academic_create_event_type(text, text) from public;
grant execute on function public.academic_create_event_type(text, text) to authenticated;

create or replace function public.academic_set_event_type_active(
  p_type_id   uuid,
  p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_type  record;
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;

  select * into v_type from public.academic_calendar_event_types where id = p_type_id;
  if v_type.id is null then
    raise exception 'Event type not found' using errcode = '02000';
  end if;
  if v_type.is_system and not p_is_active then
    raise exception 'System event types cannot be deactivated' using errcode = '42501';
  end if;

  update public.academic_calendar_event_types set is_active = p_is_active where id = p_type_id;

  perform public.fn_permission_audit(
    'academic.event_type.toggled', v_actor, null, 'event_type:' || v_type.code,
    jsonb_build_object('is_active', p_is_active)
  );
end;
$$;

revoke all on function public.academic_set_event_type_active(uuid, boolean) from public;
grant execute on function public.academic_set_event_type_active(uuid, boolean) to authenticated;

create or replace function public.academic_list_calendar(
  p_year_id         uuid,
  p_from_date       date default null,
  p_to_date         date default null,
  p_grade_id        uuid default null,
  p_stream_id       uuid default null,
  p_event_type_code text default null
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
  if not public.has_permission(v_actor, 'academic.calendar.read') then
    raise exception 'Missing academic.calendar.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id,
      'year_id', e.year_id,
      'event_type_id', e.event_type_id,
      'event_type_code', t.code,
      'event_type_label', t.label,
      'title', e.title,
      'description', e.description,
      'start_date', e.start_date,
      'end_date', e.end_date,
      'all_day', e.all_day,
      'start_time', e.start_time,
      'end_time', e.end_time,
      'grade_id', e.grade_id,
      'stream_id', e.stream_id,
      'visibility', e.visibility
    ) order by e.start_date, e.start_time nulls first, e.title)
    from public.academic_calendar_events e
    join public.academic_calendar_event_types t on t.id = e.event_type_id
    where e.year_id = p_year_id
      and (p_from_date is null or e.end_date   >= p_from_date)
      and (p_to_date   is null or e.start_date <= p_to_date)
      and (p_grade_id  is null or e.grade_id   = p_grade_id)
      and (p_stream_id is null or e.stream_id  = p_stream_id)
      and (p_event_type_code is null or t.code = p_event_type_code)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_list_calendar(uuid, date, date, uuid, uuid, text) from public;
grant execute on function public.academic_list_calendar(uuid, date, date, uuid, uuid, text) to authenticated;

create or replace function public.academic_get_calendar_event(p_event_id uuid)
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
  if not public.has_permission(v_actor, 'academic.calendar.read') then
    raise exception 'Missing academic.calendar.read' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', e.id,
    'year_id', e.year_id,
    'event_type_id', e.event_type_id,
    'event_type_code', t.code,
    'event_type_label', t.label,
    'title', e.title,
    'description', e.description,
    'start_date', e.start_date,
    'end_date', e.end_date,
    'all_day', e.all_day,
    'start_time', e.start_time,
    'end_time', e.end_time,
    'grade_id', e.grade_id,
    'stream_id', e.stream_id,
    'visibility', e.visibility,
    'created_by', e.created_by,
    'created_at', e.created_at
  )
  into v_out
  from public.academic_calendar_events e
  join public.academic_calendar_event_types t on t.id = e.event_type_id
  where e.id = p_event_id;

  if v_out is null then
    raise exception 'Event not found' using errcode = '02000';
  end if;
  return v_out;
end;
$$;

revoke all on function public.academic_get_calendar_event(uuid) from public;
grant execute on function public.academic_get_calendar_event(uuid) to authenticated;

create or replace function public.academic_create_calendar_event(
  p_year_id       uuid,
  p_event_type_id uuid,
  p_title         text,
  p_start_date    date,
  p_end_date      date,
  p_all_day       boolean default true,
  p_start_time    time default null,
  p_end_time      time default null,
  p_grade_id      uuid default null,
  p_stream_id     uuid default null,
  p_visibility    text default 'all',
  p_description   text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_id          uuid;
  v_year        record;
  v_stream_grade uuid;
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;

  select * into v_year from public.academic_years where id = p_year_id;
  if v_year.id is null then
    raise exception 'Year not found' using errcode = '02000';
  end if;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;
  if p_start_date > p_end_date then
    raise exception 'Invalid event dates' using errcode = '22023';
  end if;

  if p_stream_id is not null then
    select grade_id into v_stream_grade from public.academic_streams where id = p_stream_id;
    if v_stream_grade is null then
      raise exception 'Stream not found' using errcode = '22023';
    end if;
    if p_grade_id is not null and p_grade_id <> v_stream_grade then
      raise exception 'Stream grade does not match provided grade_id' using errcode = '22023';
    end if;
    if p_grade_id is null then
      p_grade_id := v_stream_grade;
    end if;
  end if;

  if p_visibility not in ('all','staff','admin') then
    raise exception 'Invalid visibility' using errcode = '22023';
  end if;

  insert into public.academic_calendar_events
    (year_id, event_type_id, title, description,
     start_date, end_date, all_day, start_time, end_time,
     grade_id, stream_id, visibility, created_by)
  values
    (p_year_id, p_event_type_id, p_title, p_description,
     p_start_date, p_end_date, p_all_day, p_start_time, p_end_time,
     p_grade_id, p_stream_id, p_visibility, v_actor)
  returning id into v_id;

  perform public.fn_permission_audit(
    'academic.event.created', v_actor, null, 'event:' || v_id::text,
    jsonb_build_object('title', p_title)
  );
  return v_id;
end;
$$;

revoke all on function public.academic_create_calendar_event(uuid, uuid, text, date, date, boolean, time, time, uuid, uuid, text, text) from public;
grant execute on function public.academic_create_calendar_event(uuid, uuid, text, date, date, boolean, time, time, uuid, uuid, text, text) to authenticated;

create or replace function public.academic_update_calendar_event(
  p_event_id uuid,
  p_patch    jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_event  record;
  v_year   record;
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;

  select * into v_event from public.academic_calendar_events where id = p_event_id;
  if v_event.id is null then
    raise exception 'Event not found' using errcode = '02000';
  end if;

  select * into v_year from public.academic_years where id = v_event.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  update public.academic_calendar_events set
    event_type_id = case when p_patch ? 'event_type_id' then (p_patch->>'event_type_id')::uuid else event_type_id end,
    title         = case when p_patch ? 'title'         then p_patch->>'title'         else title         end,
    description   = case when p_patch ? 'description'   then p_patch->>'description'   else description   end,
    start_date    = case when p_patch ? 'start_date'    then (p_patch->>'start_date')::date else start_date end,
    end_date      = case when p_patch ? 'end_date'      then (p_patch->>'end_date')::date   else end_date   end,
    all_day       = case when p_patch ? 'all_day'       then (p_patch->>'all_day')::boolean else all_day end,
    start_time    = case when p_patch ? 'start_time'    then nullif(p_patch->>'start_time','')::time else start_time end,
    end_time      = case when p_patch ? 'end_time'      then nullif(p_patch->>'end_time','')::time   else end_time   end,
    grade_id      = case when p_patch ? 'grade_id'      then nullif(p_patch->>'grade_id','')::uuid  else grade_id  end,
    stream_id     = case when p_patch ? 'stream_id'     then nullif(p_patch->>'stream_id','')::uuid else stream_id end,
    visibility    = case when p_patch ? 'visibility'    then p_patch->>'visibility'    else visibility    end
  where id = p_event_id;

  perform public.fn_permission_audit(
    'academic.event.updated', v_actor, null, 'event:' || p_event_id::text,
    jsonb_build_object('patch', p_patch)
  );
end;
$$;

revoke all on function public.academic_update_calendar_event(uuid, jsonb) from public;
grant execute on function public.academic_update_calendar_event(uuid, jsonb) to authenticated;

create or replace function public.academic_delete_calendar_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor  uuid := auth.uid();
  v_event  record;
  v_year   record;
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;

  select * into v_event from public.academic_calendar_events where id = p_event_id;
  if v_event.id is null then
    raise exception 'Event not found' using errcode = '02000';
  end if;

  select * into v_year from public.academic_years where id = v_event.year_id;
  if v_year.locked_at is not null then
    raise exception 'Year is locked' using errcode = '42501';
  end if;

  perform public.fn_permission_audit(
    'academic.event.deleted', v_actor, null, 'event:' || p_event_id::text,
    jsonb_build_object('title', v_event.title)
  );

  delete from public.academic_calendar_events where id = p_event_id;
end;
$$;

revoke all on function public.academic_delete_calendar_event(uuid) from public;
grant execute on function public.academic_delete_calendar_event(uuid) to authenticated;

-- =============================================================================
-- 10. RPCs — School days
-- =============================================================================

create or replace function public.academic_set_school_day_override(
  p_date          date,
  p_is_school_day boolean,
  p_reason        text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Reason required (>= 3 chars)' using errcode = '22023';
  end if;

  insert into public.academic_school_day_overrides
    (date, is_school_day, reason, created_by)
  values (p_date, p_is_school_day, p_reason, v_actor)
  on conflict (school_id, date) do update
    set is_school_day = excluded.is_school_day,
        reason = excluded.reason,
        created_by = excluded.created_by;

  perform public.fn_permission_audit(
    'academic.school_day.set', v_actor, null, 'date:' || p_date::text,
    jsonb_build_object('is_school_day', p_is_school_day, 'reason', p_reason)
  );
end;
$$;

revoke all on function public.academic_set_school_day_override(date, boolean, text) from public;
grant execute on function public.academic_set_school_day_override(date, boolean, text) to authenticated;

create or replace function public.academic_clear_school_day_override(p_date date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'academic.calendar.manage') then
    raise exception 'Missing academic.calendar.manage' using errcode = '42501';
  end if;

  delete from public.academic_school_day_overrides
  where date = p_date and school_id = (select public.ssa_school_id());

  perform public.fn_permission_audit(
    'academic.school_day.cleared', v_actor, null, 'date:' || p_date::text, '{}'::jsonb
  );
end;
$$;

revoke all on function public.academic_clear_school_day_override(date) from public;
grant execute on function public.academic_clear_school_day_override(date) to authenticated;

create or replace function public.academic_list_school_day_overrides(
  p_from_date date,
  p_to_date   date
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
  if not public.has_permission(v_actor, 'academic.calendar.read') then
    raise exception 'Missing academic.calendar.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id,
      'date', o.date,
      'is_school_day', o.is_school_day,
      'reason', o.reason,
      'created_at', o.created_at
    ) order by o.date)
    from public.academic_school_day_overrides o
    where o.date between p_from_date and p_to_date
      and o.school_id = (select public.ssa_school_id())
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.academic_list_school_day_overrides(date, date) from public;
grant execute on function public.academic_list_school_day_overrides(date, date) to authenticated;

create or replace function public.academic_count_school_days(
  p_from_date date,
  p_to_date   date
)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from generate_series(p_from_date, p_to_date, interval '1 day') d
  where public.academic_is_school_day(d::date)
    and (select public.has_permission((select auth.uid()), 'academic.calendar.read'));
$$;

revoke all on function public.academic_count_school_days(date, date) from public;
grant execute on function public.academic_count_school_days(date, date) to authenticated;

-- =============================================================================
-- 11. RPCs — Readiness framework: register a check
-- Only migrations (service_role) may register checks. Not callable by
-- authenticated users.
-- =============================================================================

create or replace function public.academic_register_term_check(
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

  insert into public.academic_term_readiness_checks
    (phase, code, label, description, severity, evaluator_rpc)
  values
    (p_phase, p_code, p_label, p_description, p_severity, p_evaluator_rpc)
  on conflict (school_id, phase, code) do update
    set label = excluded.label,
        description = excluded.description,
        severity = excluded.severity,
        evaluator_rpc = excluded.evaluator_rpc,
        is_active = true
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.academic_register_term_check(text, text, text, text, text, text) from public;
grant execute on function public.academic_register_term_check(text, text, text, text, text, text) to service_role;

-- Seed: Domain 1's own open-phase check
do $$
declare
  v_check_id uuid;
begin
  select public.academic_register_term_check(
    'open',
    'class_teachers_assigned',
    'All active streams have a class teacher',
    'Before a term can be set as current, every active stream in its year must have a class teacher assigned.',
    'blocking',
    'academic_eval_check_class_teachers'
  ) into v_check_id;
  raise notice 'Registered check: %', v_check_id;
end $$;

-- =============================================================================
-- 12. RPCs — Promotions (stubs, D-01 deferred to Domain 2)
-- =============================================================================

create or replace function public.academic_plan_promotion(
  p_from_year_id uuid,
  p_to_year_id   uuid,
  p_rows         jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'academic.promotion.plan') then
    raise exception 'Missing academic.promotion.plan' using errcode = '42501';
  end if;
  raise exception 'Promotion planning requires Domain 2 (D-01). See A6.'
    using errcode = '0A000';
end;
$$;

revoke all on function public.academic_plan_promotion(uuid, uuid, jsonb) from public;
grant execute on function public.academic_plan_promotion(uuid, uuid, jsonb) to authenticated;

create or replace function public.academic_execute_promotion(
  p_from_year_id uuid,
  p_to_year_id   uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_permission(auth.uid(), 'academic.promotion.execute') then
    raise exception 'Missing academic.promotion.execute' using errcode = '42501';
  end if;
  raise exception 'Promotion execution requires Domain 2 (D-01). See A6.'
    using errcode = '0A000';
end;
$$;

revoke all on function public.academic_plan_promotion(uuid, uuid, jsonb) from public;
grant execute on function public.academic_plan_promotion(uuid, uuid, jsonb) to authenticated;

-- =============================================================================
-- 13. Realtime publication
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'academic_years'
  ) then
    alter publication supabase_realtime add table public.academic_years;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'academic_terms'
  ) then
    alter publication supabase_realtime add table public.academic_terms;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'academic_streams'
  ) then
    alter publication supabase_realtime add table public.academic_streams;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'academic_calendar_events'
  ) then
    alter publication supabase_realtime add table public.academic_calendar_events;
  end if;
end $$;