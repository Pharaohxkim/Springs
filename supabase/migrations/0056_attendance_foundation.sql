-- 0034_attendance_foundation.sql — Domain 5 Part 5.1: Foundation
-- Owner: Domain 5 freeze contract
-- Depends on: 0001–0033.
--
-- Adds:
--   • 5 tables (registers, marks, snapshots, audit_batches, settings)
--   • Bursar grant for attendance.aggregate.read
--   • Helper attendance_is_exam_week (resolves D-04)
--   • 10 RPCs
--   • pg_notify channel: attendance_events

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.academic_streams') is null then
    raise exception 'Domain 1 missing: academic_streams';
  end if;
  if to_regclass('public.student_stream_history') is null then
    raise exception 'Domain 2 missing: student_stream_history';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'identity_get_my_scope') then
    raise exception 'Phase N missing: identity_get_my_scope';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'academic_is_school_day') then
    raise exception 'Domain 1 missing: academic_is_school_day';
  end if;
end $$;

-- =============================================================================
-- 1. Permissions — bursar read grant
-- =============================================================================

insert into public.role_permissions (role_id, permission_code)
select r.id, 'attendance.aggregate.read'
from public.roles r
where r.code = 'bursar'
on conflict do nothing;

-- =============================================================================
-- 2. Tables
-- =============================================================================

create table if not exists public.attendance_settings (
  id                        smallint primary key default 1 check (id = 1),
  school_id                 uuid not null default public.ssa_school_id(),
  allow_retroactive_days    int not null default 7 check (allow_retroactive_days >= 0),
  require_reason_for_absent boolean not null default false,
  auto_submit_after_days    int,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create trigger attendance_settings_touch
  before update on public.attendance_settings
  for each row execute function public.fn_touch_updated_at();

insert into public.attendance_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.attendance_registers (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null default public.ssa_school_id(),
  stream_id       uuid not null references public.academic_streams(id) on delete restrict,
  register_date   date not null,
  status          text not null default 'in_progress'
                  check (status in ('in_progress','submitted','reopened')),
  term_id         uuid not null references public.academic_terms(id) on delete restrict,
  opened_at       timestamptz not null default now(),
  opened_by       uuid references auth.users(id) on delete set null,
  submitted_at    timestamptz,
  submitted_by    uuid references auth.users(id) on delete set null,
  reopened_at     timestamptz,
  reopened_by     uuid references auth.users(id) on delete set null,
  reopen_reason   text,
  last_marked_at  timestamptz,
  marked_count    int not null default 0,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index if not exists attendance_registers_uniq
  on public.attendance_registers (stream_id, register_date);
create index if not exists attendance_registers_stream_date_idx
  on public.attendance_registers (stream_id, register_date desc);
create index if not exists attendance_registers_term_idx
  on public.attendance_registers (term_id, register_date desc);
create index if not exists attendance_registers_status_idx
  on public.attendance_registers (school_id, status, register_date desc);

create trigger attendance_registers_touch
  before update on public.attendance_registers
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.attendance_marks (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  register_id  uuid not null references public.attendance_registers(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  status       text not null check (status in ('present','absent','late')),
  reason       text,
  marked_by    uuid references auth.users(id) on delete set null,
  marked_at    timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create unique index if not exists attendance_marks_uniq
  on public.attendance_marks (register_id, student_id);
create index if not exists attendance_marks_register_idx
  on public.attendance_marks (register_id, status);
create index if not exists attendance_marks_student_idx
  on public.attendance_marks (student_id);

create trigger attendance_marks_touch
  before update on public.attendance_marks
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.attendance_snapshots (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null default public.ssa_school_id(),
  term_id             uuid not null references public.academic_terms(id) on delete restrict,
  student_id          uuid not null references public.students(id) on delete cascade,
  stream_id           uuid not null references public.academic_streams(id) on delete restrict,
  version_number      int not null check (version_number > 0),
  present_days        int not null default 0,
  absent_days         int not null default 0,
  late_days           int not null default 0,
  total_school_days   int not null default 0,
  percentage          numeric(5,2),
  payload             jsonb not null default '{}'::jsonb,
  published_at        timestamptz not null default now(),
  published_by        uuid references auth.users(id) on delete set null,
  created_at          timestamptz not null default now()
);

create unique index if not exists attendance_snapshots_uniq
  on public.attendance_snapshots (term_id, student_id, version_number);
create index if not exists attendance_snapshots_stream_idx
  on public.attendance_snapshots (stream_id, term_id);
create index if not exists attendance_snapshots_latest_idx
  on public.attendance_snapshots (term_id, student_id, version_number desc);

create table if not exists public.attendance_audit_batches (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid not null default public.ssa_school_id(),
  register_id           uuid not null references public.attendance_registers(id) on delete cascade,
  marker_profile_id     uuid references auth.users(id) on delete set null,
  session_id            uuid not null,
  session_started_at    timestamptz not null default now(),
  session_ended_at      timestamptz,
  changed_count         int not null default 0,
  changes               jsonb not null default '[]'::jsonb,
  submitted             boolean not null default false,
  created_at            timestamptz not null default now()
);

create unique index if not exists attendance_audit_batches_uniq
  on public.attendance_audit_batches (register_id, marker_profile_id, session_id);

-- =============================================================================
-- 3. RLS
-- =============================================================================

alter table public.attendance_settings enable row level security;
create policy attendance_settings_read on public.attendance_settings for select
  using ((select public.has_permission((select auth.uid()), 'attendance.register.read')));

alter table public.attendance_registers enable row level security;
create policy attendance_registers_read on public.attendance_registers for select
  using ((select public.has_permission((select auth.uid()), 'attendance.register.read')));

alter table public.attendance_marks enable row level security;
create policy attendance_marks_read on public.attendance_marks for select
  using ((select public.has_permission((select auth.uid()), 'attendance.register.read')));

alter table public.attendance_snapshots enable row level security;
create policy attendance_snapshots_read on public.attendance_snapshots for select
  using ((select public.has_permission((select auth.uid()), 'attendance.snapshot.read')));

alter table public.attendance_audit_batches enable row level security;
create policy attendance_audit_read on public.attendance_audit_batches for select
  using ((select public.has_permission((select auth.uid()), 'attendance.audit.read')));

-- =============================================================================
-- 4. Helpers
-- =============================================================================

-- Resolves D-04: is there an active exam this week?
create or replace function public.attendance_is_exam_week(p_date date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.exams e
    where e.status in ('entry_open','entry_closed','review_in_progress')
      and e.is_active = true
      and e.entry_open_at::date <= p_date
      and coalesce(e.review_close_at, e.entry_close_at, e.entry_open_at)::date >= p_date
  );
$$;

revoke all on function public.attendance_is_exam_week(date) from public;
grant execute on function public.attendance_is_exam_week(date) to authenticated;

-- Compute the current roster for a stream on a specific date
create or replace function public.attendance_roster_for_date(p_stream_id uuid, p_date date)
returns table (student_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (s.id) s.id
  from public.students s
  join public.student_stream_history h on h.student_id = s.id
  where h.stream_id = p_stream_id
    and h.started_on <= p_date
    and (h.ended_on is null or h.ended_on >= p_date)
  order by s.id, h.started_on desc;
$$;

revoke all on function public.attendance_roster_for_date(uuid, date) from public;
grant execute on function public.attendance_roster_for_date(uuid, date) to authenticated;

-- Caller can edit this stream's registers? (class teacher or admin)
create or replace function public.attendance_can_edit_stream(p_stream_id uuid)
returns boolean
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
  if v_actor is null then return false; end if;
  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  if v_is_admin then return true; end if;
  return exists (
    select 1 from public.academic_streams
    where id = p_stream_id and class_teacher_id = v_actor and is_active = true
  );
end;
$$;

revoke all on function public.attendance_can_edit_stream(uuid) from public;
grant execute on function public.attendance_can_edit_stream(uuid) to authenticated;

-- Caller can read this stream's registers? (anyone with allocations here + admins + class teacher)
create or replace function public.attendance_can_read_stream(p_stream_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then return false; end if;
  if public.attendance_can_edit_stream(p_stream_id) then return true; end if;
  return exists (
    select 1 from public.teaching_allocations
    where stream_id = p_stream_id and teacher_profile_id = v_actor and is_active = true
  );
end;
$$;

revoke all on function public.attendance_can_read_stream(uuid) from public;
grant execute on function public.attendance_can_read_stream(uuid) to authenticated;

-- =============================================================================
-- 5. RPCs — Reads
-- =============================================================================

create or replace function public.attendance_list_registers(
  p_stream_id uuid default null,
  p_from_date date default null,
  p_to_date   date default null,
  p_status    text default null,
  p_limit     int  default 100,
  p_offset    int  default 0
)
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
  v_streams  uuid[];
  v_total    int;
  v_items    jsonb;
begin
  if not public.has_permission(v_actor, 'attendance.register.read') then
    raise exception 'Missing attendance.register.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);
  select coalesce(array_agg(x::uuid), '{}')
  into v_streams
  from jsonb_array_elements_text(coalesce(v_scope->'stream_ids', '[]'::jsonb)) x;

  with base as (
    select
      ar.id, ar.stream_id, ar.register_date, ar.status, ar.term_id,
      ar.marked_count, ar.opened_at, ar.submitted_at,
      s.name as stream_name, s.class_teacher_id,
      g.name as grade_name, g.sequence as grade_sequence,
      y.name as year_name,
      ct.full_name as class_teacher_name,
      (select count(*)::int from public.attendance_roster_for_date(ar.stream_id, ar.register_date)) as roster_count
    from public.attendance_registers ar
    join public.academic_streams s on s.id = ar.stream_id
    join public.academic_grades g on g.id = s.grade_id
    join public.academic_years y on y.id = s.year_id
    left join public.identity_profiles ct on ct.id = s.class_teacher_id
    where (p_stream_id is null or ar.stream_id = p_stream_id)
      and (p_from_date is null or ar.register_date >= p_from_date)
      and (p_to_date is null or ar.register_date <= p_to_date)
      and (p_status is null or p_status = '' or ar.status = p_status)
      and (v_is_admin or ar.stream_id = any(v_streams))
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*) order by b.register_date desc, b.grade_sequence, b.stream_name), '[]'::jsonb)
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

revoke all on function public.attendance_list_registers(uuid, date, date, text, int, int) from public;
grant execute on function public.attendance_list_registers(uuid, date, date, text, int, int) to authenticated;

create or replace function public.attendance_get_register(
  p_stream_id uuid,
  p_date      date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_stream      record;
  v_register    record;
  v_term        record;
  v_roster      jsonb;
  v_stats       jsonb;
  v_is_school   boolean;
  v_is_exam     boolean;
  v_day_number  int;
  v_day_count   int;
  v_can_edit    boolean;
  v_can_open    boolean;
  v_can_submit  boolean;
  v_can_reopen  boolean;
begin
  if not public.has_permission(v_actor, 'attendance.register.read') then
    raise exception 'Missing attendance.register.read' using errcode = '42501';
  end if;

  if not public.attendance_can_read_stream(p_stream_id) then
    raise exception 'Not authorized for this stream' using errcode = '42501';
  end if;

  select s.id, s.name, s.grade_id, s.year_id, s.class_teacher_id,
         g.name as grade_name, y.name as year_name,
         ct.full_name as class_teacher_name
  into v_stream
  from public.academic_streams s
  join public.academic_grades g on g.id = s.grade_id
  join public.academic_years y on y.id = s.year_id
  left join public.identity_profiles ct on ct.id = s.class_teacher_id
  where s.id = p_stream_id;

  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  select * into v_register
  from public.attendance_registers
  where stream_id = p_stream_id and register_date = p_date;

  if v_register.id is not null then
    select * into v_term from public.academic_terms where id = v_register.term_id;
  else
    select * into v_term from public.academic_terms
    where year_id = v_stream.year_id and p_date between start_date and end_date
    limit 1;
  end if;

  if v_term.id is not null then
    v_day_number := greatest(1, p_date - v_term.start_date + 1);
    v_day_count := v_term.end_date - v_term.start_date + 1;
  end if;

  v_is_school := public.academic_is_school_day(p_date);
  v_is_exam := public.attendance_is_exam_week(p_date);

  -- Roster with marks
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_id', r.student_id,
    'admission_number', s.admission_number,
    'full_name', s.full_name,
    'photo_url', s.photo_url,
    'mark_status', am.status,
    'mark_reason', am.reason,
    'marked_at', am.marked_at
  ) order by s.full_name), '[]'::jsonb)
  into v_roster
  from public.attendance_roster_for_date(p_stream_id, p_date) r
  join public.students s on s.id = r.student_id
  left join public.attendance_marks am
    on am.register_id = v_register.id and am.student_id = r.student_id;

  -- Stats
  select jsonb_build_object(
    'total', coalesce(count(*), 0),
    'present', coalesce(count(*) filter (where am.status = 'present'), 0),
    'absent',  coalesce(count(*) filter (where am.status = 'absent'), 0),
    'late',    coalesce(count(*) filter (where am.status = 'late'), 0),
    'marked',  coalesce(count(*) filter (where am.status is not null), 0),
    'unmarked',coalesce(count(*) filter (where am.status is null), 0)
  )
  into v_stats
  from public.attendance_roster_for_date(p_stream_id, p_date) r
  left join public.attendance_marks am
    on am.register_id = v_register.id and am.student_id = r.student_id;

  v_can_edit := public.attendance_can_edit_stream(p_stream_id)
    and (v_register.id is null or v_register.status in ('in_progress','reopened'));

  v_can_open := public.has_permission(v_actor, 'attendance.register.open')
    and public.attendance_can_edit_stream(p_stream_id)
    and v_register.id is null
    and v_is_school
    and p_date <= current_date
    and p_date >= current_date - (select allow_retroactive_days from public.attendance_settings where id = 1)
    and v_term.id is not null;

  v_can_submit := public.has_permission(v_actor, 'attendance.register.submit')
    and public.attendance_can_edit_stream(p_stream_id)
    and v_register.id is not null
    and v_register.status in ('in_progress','reopened')
    and coalesce((v_stats->>'unmarked')::int, 0) = 0;

  v_can_reopen := public.has_permission(v_actor, 'attendance.register.reopen')
    and v_register.id is not null
    and v_register.status = 'submitted';

  return jsonb_build_object(
    'stream', jsonb_build_object(
      'id', v_stream.id,
      'name', v_stream.name,
      'grade_id', v_stream.grade_id,
      'grade_name', v_stream.grade_name,
      'year_id', v_stream.year_id,
      'year_name', v_stream.year_name,
      'class_teacher_id', v_stream.class_teacher_id,
      'class_teacher_name', v_stream.class_teacher_name
    ),
    'date', p_date,
    'is_school_day', v_is_school,
    'is_exam_period', v_is_exam,
    'term', case when v_term.id is null then null else jsonb_build_object(
      'id', v_term.id,
      'name', v_term.name,
      'start_date', v_term.start_date,
      'end_date', v_term.end_date,
      'day_number', v_day_number,
      'day_count', v_day_count
    ) end,
    'register', case when v_register.id is null then null else jsonb_build_object(
      'id', v_register.id,
      'status', v_register.status,
      'opened_at', v_register.opened_at,
      'submitted_at', v_register.submitted_at,
      'reopened_at', v_register.reopened_at,
      'reopen_reason', v_register.reopen_reason,
      'marked_count', v_register.marked_count
    ) end,
    'roster', v_roster,
    'stats', v_stats,
    'can_open', v_can_open,
    'can_edit', v_can_edit,
    'can_submit', v_can_submit,
    'can_reopen', v_can_reopen
  );
end;
$$;

revoke all on function public.attendance_get_register(uuid, date) from public;
grant execute on function public.attendance_get_register(uuid, date) to authenticated;

create or replace function public.attendance_get_my_today()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_stream  record;
  v_results jsonb := '[]'::jsonb;
  v_reg     record;
  v_is_school boolean;
  v_roster_count int;
  v_marked int;
begin
  if not public.has_permission(v_actor, 'attendance.register.read') then
    raise exception 'Missing attendance.register.read' using errcode = '42501';
  end if;

  v_is_school := public.academic_is_school_day(current_date);

  for v_stream in
    select s.id, s.name, g.name as grade_name
    from public.academic_streams s
    join public.academic_grades g on g.id = s.grade_id
    where s.class_teacher_id = v_actor and s.is_active = true
  loop
    select * into v_reg
    from public.attendance_registers
    where stream_id = v_stream.id and register_date = current_date;

    select count(*)::int into v_roster_count
    from public.attendance_roster_for_date(v_stream.id, current_date);

    select count(*)::int into v_marked
    from public.attendance_marks
    where register_id = v_reg.id;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'stream_id', v_stream.id,
      'stream_name', v_stream.name,
      'grade_name', v_stream.grade_name,
      'register_id', v_reg.id,
      'register_status', v_reg.status,
      'is_school_day', v_is_school,
      'roster_count', v_roster_count,
      'marked_count', coalesce(v_marked, 0)
    ));
  end loop;

  return jsonb_build_object(
    'date', current_date,
    'is_school_day', v_is_school,
    'streams', v_results
  );
end;
$$;

revoke all on function public.attendance_get_my_today() from public;
grant execute on function public.attendance_get_my_today() to authenticated;

-- =============================================================================
-- 6. RPCs — Writes
-- =============================================================================

create or replace function public.attendance_open_register(
  p_stream_id uuid,
  p_date      date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_stream      record;
  v_term        record;
  v_id          uuid;
  v_settings    record;
begin
  if not public.has_permission(v_actor, 'attendance.register.open') then
    raise exception 'Missing attendance.register.open' using errcode = '42501';
  end if;
  if not public.attendance_can_edit_stream(p_stream_id) then
    raise exception 'Not authorized for this stream' using errcode = '42501';
  end if;

  if p_date > current_date then
    raise exception 'Cannot open register for a future date' using errcode = '22023';
  end if;

  select * into v_settings from public.attendance_settings where id = 1;
  if p_date < current_date - v_settings.allow_retroactive_days
     and not (public.identity_get_my_scope()->>'is_admin')::boolean then
    raise exception 'Cannot open register more than % days in the past',
      v_settings.allow_retroactive_days using errcode = '22023';
  end if;

  if not public.academic_is_school_day(p_date) then
    raise exception 'Not a school day' using errcode = '22023';
  end if;

  select s.id, s.year_id into v_stream
  from public.academic_streams s where s.id = p_stream_id;
  if v_stream.id is null then
    raise exception 'Stream not found' using errcode = '02000';
  end if;

  select * into v_term
  from public.academic_terms
  where year_id = v_stream.year_id and p_date between start_date and end_date
  limit 1;
  if v_term.id is null then
    raise exception 'Date is not within any term' using errcode = '22023';
  end if;
  if v_term.closed_at is not null then
    raise exception 'Term is closed' using errcode = '42501';
  end if;

  -- Idempotent open
  select id into v_id from public.attendance_registers
  where stream_id = p_stream_id and register_date = p_date;

  if v_id is not null then
    return public.attendance_get_register(p_stream_id, p_date);
  end if;

  insert into public.attendance_registers
    (stream_id, register_date, term_id, status, opened_by)
  values
    (p_stream_id, p_date, v_term.id, 'in_progress', v_actor)
  returning id into v_id;

  perform public.fn_permission_audit(
    'attendance.register.opened', v_actor, null, 'register:' || v_id::text,
    jsonb_build_object('stream_id', p_stream_id, 'date', p_date)
  );

  perform pg_notify(
    'attendance_events',
    jsonb_build_object(
      'kind', 'attendance.register_opened',
      'register_id', v_id,
      'stream_id', p_stream_id,
      'date', p_date
    )::text
  );

  return public.attendance_get_register(p_stream_id, p_date);
end;
$$;

revoke all on function public.attendance_open_register(uuid, date) from public;
grant execute on function public.attendance_open_register(uuid, date) to authenticated;

create or replace function public.attendance_save_marks_batch(
  p_register_id uuid,
  p_session_id  uuid,
  p_marks       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_register    record;
  v_row         record;
  v_saved       int := 0;
  v_rejected    jsonb := '[]'::jsonb;
  v_changes     jsonb := '[]'::jsonb;
  v_new_count   int;
begin
  if not public.has_permission(v_actor, 'attendance.register.save') then
    raise exception 'Missing attendance.register.save' using errcode = '42501';
  end if;
  if p_session_id is null then
    raise exception 'session_id required' using errcode = '22023';
  end if;

  select * into v_register from public.attendance_registers where id = p_register_id;
  if v_register.id is null then
    raise exception 'Register not found' using errcode = '02000';
  end if;
  if v_register.status not in ('in_progress','reopened') then
    raise exception 'Cannot edit: register is %', v_register.status using errcode = '22023';
  end if;

  if not public.attendance_can_edit_stream(v_register.stream_id) then
    raise exception 'Not authorized for this register' using errcode = '42501';
  end if;

  if p_marks is null or jsonb_typeof(p_marks) <> 'array' then
    raise exception 'p_marks must be an array' using errcode = '22023';
  end if;

  for v_row in
    select * from jsonb_to_recordset(p_marks) as x(
      student_id uuid, status text, reason text
    )
  loop
    begin
      if v_row.status not in ('present','absent','late') then
        raise exception 'Invalid status: %', v_row.status;
      end if;

      -- Student must be on today's roster for this stream
      if not exists (
        select 1 from public.attendance_roster_for_date(
          v_register.stream_id, v_register.register_date
        ) r
        where r.student_id = v_row.student_id
      ) then
        raise exception 'Student not on roster';
      end if;

      insert into public.attendance_marks
        (register_id, student_id, status, reason, marked_by)
      values
        (p_register_id, v_row.student_id, v_row.status, v_row.reason, v_actor)
      on conflict (register_id, student_id) do update set
        status = excluded.status,
        reason = excluded.reason,
        marked_by = v_actor,
        updated_at = now();

      v_saved := v_saved + 1;
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'student_id', v_row.student_id,
        'status', v_row.status
      ));
    exception when others then
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object(
        'student_id', v_row.student_id,
        'error', sqlerrm
      ));
    end;
  end loop;

  if v_saved > 0 then
    select count(*)::int into v_new_count
    from public.attendance_marks where register_id = p_register_id;

    update public.attendance_registers
    set marked_count = v_new_count, last_marked_at = now()
    where id = p_register_id;

    insert into public.attendance_audit_batches
      (register_id, marker_profile_id, session_id, changed_count, changes)
    values
      (p_register_id, v_actor, p_session_id, v_saved, v_changes)
    on conflict (register_id, marker_profile_id, session_id) do update set
      changes = public.attendance_audit_batches.changes || excluded.changes,
      changed_count = public.attendance_audit_batches.changed_count + excluded.changed_count,
      session_ended_at = now();
  end if;

  return jsonb_build_object(
    'saved', v_saved,
    'rejected', v_rejected,
    'marked_count', coalesce(v_new_count, v_register.marked_count)
  );
end;
$$;

revoke all on function public.attendance_save_marks_batch(uuid, uuid, jsonb) from public;
grant execute on function public.attendance_save_marks_batch(uuid, uuid, jsonb) to authenticated;

create or replace function public.attendance_submit_register(p_register_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_register    record;
  v_stream      record;
  v_unmarked    int;
  v_unmarked_list jsonb;
  v_absentees   jsonb;
  v_present_count int;
  v_guardian    uuid;
begin
  if not public.has_permission(v_actor, 'attendance.register.submit') then
    raise exception 'Missing attendance.register.submit' using errcode = '42501';
  end if;

  select * into v_register from public.attendance_registers where id = p_register_id;
  if v_register.id is null then
    raise exception 'Register not found' using errcode = '02000';
  end if;
  if v_register.status not in ('in_progress','reopened') then
    raise exception 'Cannot submit: register is %', v_register.status using errcode = '22023';
  end if;
  if not public.attendance_can_edit_stream(v_register.stream_id) then
    raise exception 'Not authorized for this register' using errcode = '42501';
  end if;

  -- All roster students marked?
  select count(*), coalesce(jsonb_agg(jsonb_build_object(
    'student_id', r.student_id,
    'full_name', s.full_name,
    'admission_number', s.admission_number
  )), '[]'::jsonb)
  into v_unmarked, v_unmarked_list
  from public.attendance_roster_for_date(v_register.stream_id, v_register.register_date) r
  join public.students s on s.id = r.student_id
  where not exists (
    select 1 from public.attendance_marks am
    where am.register_id = p_register_id and am.student_id = r.student_id
  );

  if v_unmarked > 0 then
    raise exception 'Cannot submit: % student(s) unmarked', v_unmarked using errcode = '22023';
  end if;

  update public.attendance_registers
  set status = 'submitted', submitted_at = now(), submitted_by = v_actor
  where id = p_register_id;

  -- Audit batch marked submitted
  update public.attendance_audit_batches
  set submitted = true, session_ended_at = coalesce(session_ended_at, now())
  where register_id = p_register_id and submitted = false;

  -- Build event payload
  select coalesce(jsonb_agg(jsonb_build_object(
    'student_id', s.id,
    'full_name', s.full_name,
    'admission_number', s.admission_number,
    'reason', am.reason
  )), '[]'::jsonb)
  into v_absentees
  from public.attendance_marks am
  join public.students s on s.id = am.student_id
  where am.register_id = p_register_id and am.status = 'absent';

  select count(*)::int into v_present_count
  from public.attendance_marks
  where register_id = p_register_id and status in ('present','late');

  select name into v_stream from public.academic_streams where id = v_register.stream_id;

  perform public.fn_permission_audit(
    'attendance.register.submitted', v_actor, null, 'register:' || p_register_id::text,
    jsonb_build_object(
      'stream_id', v_register.stream_id,
      'date', v_register.register_date,
      'absentees_count', jsonb_array_length(v_absentees)
    )
  );

  perform pg_notify(
    'attendance_events',
    jsonb_build_object(
      'kind', 'attendance.register_submitted',
      'register_id', p_register_id,
      'stream_id', v_register.stream_id,
      'stream_name', v_stream,
      'date', v_register.register_date,
      'present_count', v_present_count,
      'absentees', v_absentees
    )::text
  );

  return jsonb_build_object(
    'submitted', true,
    'submitted_at', now(),
    'absentees_count', jsonb_array_length(v_absentees)
  );
end;
$$;

revoke all on function public.attendance_submit_register(uuid) from public;
grant execute on function public.attendance_submit_register(uuid) to authenticated;

create or replace function public.attendance_reopen_register(
  p_register_id uuid,
  p_reason      text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor    uuid := auth.uid();
  v_register record;
begin
  if not public.has_permission(v_actor, 'attendance.register.reopen') then
    raise exception 'Missing attendance.register.reopen' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
  end if;

  select * into v_register from public.attendance_registers where id = p_register_id;
  if v_register.id is null then
    raise exception 'Register not found' using errcode = '02000';
  end if;
  if v_register.status <> 'submitted' then
    raise exception 'Cannot reopen: register is %', v_register.status using errcode = '22023';
  end if;

  update public.attendance_registers
  set status = 'reopened',
      reopened_at = now(),
      reopened_by = v_actor,
      reopen_reason = p_reason
  where id = p_register_id;

  perform public.fn_permission_audit(
    'attendance.register.reopened', v_actor, null, 'register:' || p_register_id::text,
    jsonb_build_object('reason', p_reason)
  );

  perform pg_notify(
    'attendance_events',
    jsonb_build_object(
      'kind', 'attendance.register_reopened',
      'register_id', p_register_id,
      'stream_id', v_register.stream_id,
      'date', v_register.register_date,
      'reason', p_reason
    )::text
  );

  return jsonb_build_object('reopened', true, 'reopened_at', now());
end;
$$;

revoke all on function public.attendance_reopen_register(uuid, text) from public;
grant execute on function public.attendance_reopen_register(uuid, text) to authenticated;

-- =============================================================================
-- 7. RPCs — Aggregates (feeds Domain 4 report cards via D-05)
-- =============================================================================

create or replace function public.attendance_get_student_summary(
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
  v_actor       uuid := auth.uid();
  v_scope       jsonb;
  v_is_admin    boolean;
  v_can_read    boolean := false;
  v_present     int;
  v_absent      int;
  v_late        int;
  v_total       int;
  v_pct         numeric;
  v_stream_id   uuid;
  v_student     record;
  v_monthly     jsonb;
begin
  if not public.has_permission(v_actor, 'attendance.aggregate.read') then
    raise exception 'Missing attendance.aggregate.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  if v_is_admin then v_can_read := true; end if;

  if not v_can_read and exists (
    select 1 from public.students where id = p_student_id and profile_id = v_actor
  ) then v_can_read := true; end if;

  if not v_can_read and exists (
    select 1 from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = p_student_id and g.profile_id = v_actor and g.deleted_at is null
  ) then v_can_read := true; end if;

  if not v_can_read then
    -- teacher-of-stream check
    if exists (
      select 1 from public.students s
      join public.academic_streams str on str.id = s.current_stream_id
      where s.id = p_student_id
        and (str.class_teacher_id = v_actor
          or exists (
            select 1 from public.teaching_allocations ta
            where ta.stream_id = str.id and ta.teacher_profile_id = v_actor and ta.is_active = true
          ))
    ) then
      v_can_read := true;
    end if;
  end if;

  if not v_can_read then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select * into v_student from public.students where id = p_student_id;
  if v_student.id is null then
    raise exception 'Student not found' using errcode = '02000';
  end if;

  select stream_id into v_stream_id
  from public.student_stream_history
  where student_id = p_student_id and ended_on is null
  limit 1;

  select
    count(*) filter (where am.status = 'present'),
    count(*) filter (where am.status = 'absent'),
    count(*) filter (where am.status = 'late'),
    count(*)
  into v_present, v_absent, v_late, v_total
  from public.attendance_registers ar
  join public.attendance_marks am on am.register_id = ar.id
  where am.student_id = p_student_id
    and ar.term_id = p_term_id
    and ar.status = 'submitted';

  if v_total > 0 then
    v_pct := round(((v_present + v_late)::numeric / v_total) * 100, 2);
  end if;

  -- Monthly breakdown
  select coalesce(jsonb_agg(jsonb_build_object(
    'month', m,
    'present', p,
    'absent', a,
    'late', l,
    'total', t
  ) order by m), '[]'::jsonb)
  into v_monthly
  from (
    select
      to_char(ar.register_date, 'YYYY-MM') as m,
      count(*) filter (where am.status = 'present')::int as p,
      count(*) filter (where am.status = 'absent')::int as a,
      count(*) filter (where am.status = 'late')::int as l,
      count(*)::int as t
    from public.attendance_registers ar
    join public.attendance_marks am on am.register_id = ar.id
    where am.student_id = p_student_id
      and ar.term_id = p_term_id
      and ar.status = 'submitted'
    group by 1
  ) x;

  return jsonb_build_object(
    'student', jsonb_build_object(
      'id', v_student.id,
      'full_name', v_student.full_name,
      'admission_number', v_student.admission_number,
      'stream_id', v_stream_id
    ),
    'term_id', p_term_id,
    'present_days', coalesce(v_present, 0),
    'absent_days', coalesce(v_absent, 0),
    'late_days', coalesce(v_late, 0),
    'total_days', coalesce(v_total, 0),
    'percentage', v_pct,
    'monthly', v_monthly
  );
end;
$$;

revoke all on function public.attendance_get_student_summary(uuid, uuid) from public;
grant execute on function public.attendance_get_student_summary(uuid, uuid) to authenticated;

create or replace function public.attendance_get_stream_summary(
  p_stream_id uuid,
  p_term_id   uuid
)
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
  if not public.has_permission(v_actor, 'attendance.aggregate.read') then
    raise exception 'Missing attendance.aggregate.read' using errcode = '42501';
  end if;

  v_scope := public.identity_get_my_scope();
  v_is_admin := coalesce((v_scope->>'is_admin')::boolean, false);

  if not v_is_admin and not public.attendance_can_read_stream(p_stream_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'student_id', x.student_id,
      'full_name', x.full_name,
      'admission_number', x.admission_number,
      'present_days', x.present_days,
      'absent_days', x.absent_days,
      'late_days', x.late_days,
      'total_days', x.total_days,
      'percentage', case when x.total_days > 0
        then round(((x.present_days + x.late_days)::numeric / x.total_days) * 100, 2)
        else null end
    ) order by x.full_name)
    from (
      select
        s.id as student_id, s.full_name, s.admission_number,
        count(*) filter (where am.status = 'present')::int as present_days,
        count(*) filter (where am.status = 'absent')::int as absent_days,
        count(*) filter (where am.status = 'late')::int as late_days,
        count(*)::int as total_days
      from public.students s
      join public.attendance_marks am on am.student_id = s.id
      join public.attendance_registers ar on ar.id = am.register_id
      where ar.stream_id = p_stream_id
        and ar.term_id = p_term_id
        and ar.status = 'submitted'
      group by s.id, s.full_name, s.admission_number
    ) x
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.attendance_get_stream_summary(uuid, uuid) from public;
grant execute on function public.attendance_get_stream_summary(uuid, uuid) to authenticated;

-- =============================================================================
-- 8. RPCs — Audit read
-- =============================================================================

create or replace function public.attendance_list_audit(p_register_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'attendance.audit.read') then
    raise exception 'Missing attendance.audit.read' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', ab.id,
      'marker_name', ip.full_name,
      'session_started_at', ab.session_started_at,
      'session_ended_at', ab.session_ended_at,
      'changed_count', ab.changed_count,
      'submitted', ab.submitted,
      'changes', ab.changes
    ) order by ab.session_started_at desc)
    from public.attendance_audit_batches ab
    left join public.identity_profiles ip on ip.id = ab.marker_profile_id
    where ab.register_id = p_register_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.attendance_list_audit(uuid) from public;
grant execute on function public.attendance_list_audit(uuid) to authenticated;

-- =============================================================================
-- 9. Realtime
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attendance_registers'
  ) then
    alter publication supabase_realtime add table public.attendance_registers;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attendance_marks'
  ) then
    alter publication supabase_realtime add table public.attendance_marks;
  end if;
end $$;