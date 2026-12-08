-- 0028_assessment_foundation.sql — Domain 4 Part 4.1: Foundation
-- Owner: Domain 4 freeze contract
-- Depends on: 0001–0027.
--
-- Adds:
--   • 9 new assessment permissions
--   • Role bundle grants
--   • 14 tables (grade scales, exams, exam versions, per-class assignment,
--     per-subject config, per-cell status, marks, reviews, snapshots,
--     comments, audit batches, report card instances, readiness framework)
--   • Seed: 8-4-4 grade scale + CBC 2025 grade scale
--   • assessment_settings singleton
--   • INSERT trigger on academic_terms that seeds 3 exams per term
--   • 16 RPCs (grade scales, settings, exams)
--   • pg_notify channel: assessment_events

-- =============================================================================
-- 0. Preconditions
-- =============================================================================

do $$
begin
  if to_regclass('public.academic_terms') is null then
    raise exception 'Domain 1 missing: academic_terms';
  end if;
  if to_regclass('public.academic_streams') is null then
    raise exception 'Domain 1 missing: academic_streams';
  end if;
  if to_regclass('public.students') is null then
    raise exception 'Domain 2 missing: students';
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
  ('assessment.exam.reopen_window',          'assessment', 'global', 'Reopen a published exam'),
  ('assessment.exam.assign_markers',         'assessment', 'global', 'Assign markers to exam classes'),
  ('assessment.exam.assign_reviewers',       'assessment', 'global', 'Assign reviewers to exam classes'),
  ('assessment.exam.comment.write',          'assessment', 'global', 'Write class teacher comments'),
  ('assessment.exam.comment.principal',      'assessment', 'global', 'Write principal comments'),
  ('assessment.exam.audit.read',             'assessment', 'global', 'Read exam audit trail'),
  ('assessment.exam.export',                 'assessment', 'global', 'Export exam marklists'),
  ('assessment.grade_scale.manage',          'assessment', 'global', 'Manage grade scales'),
  ('assessment.exam.deactivate',             'assessment', 'global', 'Deactivate an exam')
on conflict (code) do nothing;

-- =============================================================================
-- 2. Role bundle grants
-- =============================================================================

-- Principal: everything except comment.write (class teacher's own)
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'principal'
  and p.code in (
    'assessment.exam.reopen_window', 'assessment.exam.assign_markers',
    'assessment.exam.assign_reviewers', 'assessment.exam.comment.principal',
    'assessment.exam.audit.read', 'assessment.exam.export',
    'assessment.grade_scale.manage', 'assessment.exam.deactivate'
  )
on conflict do nothing;

-- Deputy: review-heavy; can assign markers/reviewers, but not publish/reopen
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'deputy'
  and p.code in (
    'assessment.exam.assign_markers', 'assessment.exam.assign_reviewers',
    'assessment.exam.audit.read', 'assessment.exam.export'
  )
on conflict do nothing;

-- Class teacher: comment.write, export, report cards
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'class_teacher'
  and p.code in (
    'assessment.exam.comment.write', 'assessment.exam.export'
  )
on conflict do nothing;

-- Bursar: read-only exam + report cards (added in Foundation; already has exam.read/report_card.read in base seed)
-- No new grants for bursar.

-- =============================================================================
-- 3. Tables
-- =============================================================================

create table if not exists public.grade_scales (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null default public.ssa_school_id(),
  name        text not null,
  description text,
  is_default  boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists grade_scales_name_uniq
  on public.grade_scales (school_id, lower(name));
create unique index if not exists grade_scales_default_uniq
  on public.grade_scales (school_id) where is_default = true;

create trigger grade_scales_touch
  before update on public.grade_scales
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.grade_scale_bands (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null default public.ssa_school_id(),
  scale_id       uuid not null references public.grade_scales(id) on delete cascade,
  label          text not null,
  min_percentage numeric(5,2) not null check (min_percentage >= 0 and min_percentage <= 100),
  max_percentage numeric(5,2) not null check (max_percentage >= 0 and max_percentage <= 100),
  points         smallint not null check (points >= 1 and points <= 20),
  sort_order     smallint not null,
  created_at     timestamptz not null default now(),
  constraint bands_range_check check (min_percentage < max_percentage)
);

create unique index if not exists bands_scale_label_uniq
  on public.grade_scale_bands (scale_id, lower(label));
create unique index if not exists bands_scale_order_uniq
  on public.grade_scale_bands (scale_id, sort_order);

create table if not exists public.assessment_settings (
  id                              smallint primary key default 1 check (id = 1),
  school_id                       uuid not null default public.ssa_school_id(),
  default_grade_scale_id          uuid references public.grade_scales(id) on delete set null,
  auto_seed_exams_on_term_create  boolean not null default true,
  default_max_marks_per_subject   smallint not null default 100
                                  check (default_max_marks_per_subject between 1 and 1000),
  entry_open_lead_days            smallint not null default 0,
  entry_close_lead_days           smallint not null default 0,
  review_open_lead_days           smallint not null default 1,
  publish_requires_all_reviews    boolean not null default true,
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now()
);

create trigger assessment_settings_touch
  before update on public.assessment_settings
  for each row execute function public.fn_touch_updated_at();

insert into public.assessment_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.exams (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null default public.ssa_school_id(),
  term_id             uuid not null references public.academic_terms(id) on delete restrict,
  year_id             uuid not null references public.academic_years(id) on delete restrict,
  name                text not null,
  exam_type           text not null check (exam_type in ('opener','midterm','end_of_term','end_of_year')),
  sequence            smallint not null check (sequence between 1 and 10),
  entry_open_at       timestamptz,
  entry_close_at      timestamptz,
  review_open_at      timestamptz,
  review_close_at     timestamptz,
  status              text not null default 'draft'
                      check (status in ('draft','scheduled','entry_open','entry_closed','review_in_progress','published','cancelled')),
  is_active           boolean not null default true,
  deactivated_at      timestamptz,
  deactivated_by      uuid references auth.users(id) on delete set null,
  deactivation_reason text,
  current_version_id  uuid,  -- FK set after exam_versions created (circular); enforced via RPC
  created_by          uuid references auth.users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create unique index if not exists exams_term_sequence_uniq
  on public.exams (term_id, sequence) where is_active = true;
create index if not exists exams_year_status_idx
  on public.exams (school_id, year_id, status, is_active);
create index if not exists exams_term_idx
  on public.exams (term_id);

create trigger exams_touch
  before update on public.exams
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.exam_versions (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null default public.ssa_school_id(),
  exam_id         uuid not null references public.exams(id) on delete cascade,
  version_number  int not null check (version_number > 0),
  published_at    timestamptz not null default now(),
  published_by    uuid references auth.users(id) on delete set null,
  notes           text
);

create unique index if not exists exam_versions_uniq
  on public.exam_versions (exam_id, version_number);
create index if not exists exam_versions_latest_idx
  on public.exam_versions (exam_id, version_number desc);

create table if not exists public.exam_streams (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null default public.ssa_school_id(),
  exam_id             uuid not null references public.exams(id) on delete cascade,
  stream_id           uuid not null references public.academic_streams(id) on delete restrict,
  marker_profile_id   uuid references auth.users(id) on delete set null,
  marker_assigned_at  timestamptz,
  marker_assigned_by  uuid references auth.users(id) on delete set null,
  is_dual_assigned    boolean not null default false,
  reviewer_profile_id uuid references auth.users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create unique index if not exists exam_streams_uniq
  on public.exam_streams (exam_id, stream_id);
create index if not exists exam_streams_marker_idx
  on public.exam_streams (marker_profile_id) where marker_profile_id is not null;

create trigger exam_streams_touch
  before update on public.exam_streams
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.exam_subjects (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null default public.ssa_school_id(),
  exam_id         uuid not null references public.exams(id) on delete cascade,
  subject_id      uuid not null references public.subjects(id) on delete restrict,
  max_marks       numeric(6,2) not null default 100 check (max_marks > 0),
  has_sections    boolean not null default false,
  sections        jsonb not null default '[]'::jsonb,
  total_max_marks numeric(6,2) not null default 100 check (total_max_marks > 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index if not exists exam_subjects_uniq
  on public.exam_subjects (exam_id, subject_id);

create trigger exam_subjects_touch
  before update on public.exam_subjects
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.exam_subject_status (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null default public.ssa_school_id(),
  exam_id          uuid not null references public.exams(id) on delete cascade,
  stream_id        uuid not null references public.academic_streams(id) on delete restrict,
  subject_id       uuid not null references public.subjects(id) on delete restrict,
  status           text not null default 'pending'
                   check (status in ('pending','in_progress','submitted','returned','reviewed','published')),
  submitted_at     timestamptz,
  submitted_by     uuid references auth.users(id) on delete set null,
  reviewed_at      timestamptz,
  reviewed_by      uuid references auth.users(id) on delete set null,
  return_reason    text,
  returned_at      timestamptz,
  returned_by      uuid references auth.users(id) on delete set null,
  last_marked_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create unique index if not exists ess_uniq
  on public.exam_subject_status (exam_id, stream_id, subject_id);
create index if not exists ess_status_idx
  on public.exam_subject_status (exam_id, status);

create trigger ess_touch
  before update on public.exam_subject_status
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.marks (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null default public.ssa_school_id(),
  exam_id         uuid not null references public.exams(id) on delete cascade,
  stream_id       uuid not null references public.academic_streams(id) on delete restrict,
  subject_id      uuid not null references public.subjects(id) on delete restrict,
  student_id      uuid not null references public.students(id) on delete restrict,
  raw_marks       numeric(6,2),
  sections        jsonb not null default '[]'::jsonb,
  total_marks     numeric(6,2),
  percentage      numeric(5,2),
  grade           text,
  points          smallint,
  subject_comment text,
  entered_by      uuid references auth.users(id) on delete set null,
  entered_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  version_id      uuid references public.exam_versions(id) on delete set null,
  is_active       boolean not null default true
);

create unique index if not exists marks_uniq
  on public.marks (exam_id, stream_id, subject_id, student_id);
create index if not exists marks_exam_stream_subject_idx
  on public.marks (exam_id, stream_id, subject_id) where is_active = true;
create index if not exists marks_student_idx
  on public.marks (student_id, exam_id);
create index if not exists marks_version_idx
  on public.marks (version_id) where version_id is not null;

create trigger marks_touch
  before update on public.marks
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.exam_reviews (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null default public.ssa_school_id(),
  exam_id           uuid not null references public.exams(id) on delete cascade,
  stream_id         uuid not null references public.academic_streams(id) on delete restrict,
  subject_id        uuid not null references public.subjects(id) on delete restrict,
  action            text not null check (action in ('submitted','returned','approved','waived')),
  actor_profile_id  uuid references auth.users(id) on delete set null,
  reason            text,
  created_at        timestamptz not null default now()
);

create index if not exists exam_reviews_cell_idx
  on public.exam_reviews (exam_id, stream_id, subject_id, created_at desc);

create table if not exists public.exam_snapshots (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null default public.ssa_school_id(),
  exam_id      uuid not null references public.exams(id) on delete cascade,
  stream_id    uuid not null references public.academic_streams(id) on delete restrict,
  version_id   uuid not null references public.exam_versions(id) on delete cascade,
  payload      jsonb not null default '{}'::jsonb,
  published_at timestamptz not null default now()
);

create unique index if not exists exam_snapshots_uniq
  on public.exam_snapshots (exam_id, stream_id, version_id);
create index if not exists exam_snapshots_stream_idx
  on public.exam_snapshots (stream_id, published_at desc);

create table if not exists public.exam_comments (
  id                          uuid primary key default gen_random_uuid(),
  school_id                   uuid not null default public.ssa_school_id(),
  exam_id                     uuid not null references public.exams(id) on delete cascade,
  student_id                  uuid not null references public.students(id) on delete restrict,
  class_teacher_comment       text,
  class_teacher_commented_at  timestamptz,
  class_teacher_commented_by  uuid references auth.users(id) on delete set null,
  principal_comment           text,
  principal_commented_at      timestamptz,
  principal_commented_by      uuid references auth.users(id) on delete set null,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

create unique index if not exists exam_comments_uniq
  on public.exam_comments (exam_id, student_id);

create trigger exam_comments_touch
  before update on public.exam_comments
  for each row execute function public.fn_touch_updated_at();

create table if not exists public.exam_audit_batches (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null default public.ssa_school_id(),
  exam_id             uuid not null references public.exams(id) on delete cascade,
  stream_id           uuid not null references public.academic_streams(id) on delete restrict,
  subject_id          uuid not null references public.subjects(id) on delete restrict,
  marker_profile_id   uuid references auth.users(id) on delete set null,
  session_id          uuid,
  session_started_at  timestamptz,
  session_ended_at    timestamptz,
  changed_count       int not null default 0,
  changes             jsonb not null default '[]'::jsonb,
  submitted           boolean not null default false,
  created_at          timestamptz not null default now()
);

create index if not exists eab_cell_idx
  on public.exam_audit_batches (exam_id, stream_id, subject_id, created_at desc);
create index if not exists eab_marker_idx
  on public.exam_audit_batches (marker_profile_id, created_at desc);

create table if not exists public.report_card_instances (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null default public.ssa_school_id(),
  exam_id           uuid not null references public.exams(id) on delete cascade,
  student_id        uuid not null references public.students(id) on delete restrict,
  stream_id         uuid not null references public.academic_streams(id) on delete restrict,
  verification_code text not null,
  verification_url  text not null,
  pdf_storage_path  text,
  pdf_generated_at  timestamptz,
  pdf_size_bytes    int,
  viewed_at         timestamptz,
  created_at        timestamptz not null default now()
);

create unique index if not exists rci_uniq
  on public.report_card_instances (exam_id, student_id);
create unique index if not exists rci_code_uniq
  on public.report_card_instances (verification_code);

create table if not exists public.assessment_exam_readiness_checks (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null default public.ssa_school_id(),
  phase         text not null check (phase in ('close','open')),
  code          text not null,
  label         text not null,
  description   text,
  severity      text not null check (severity in ('blocking','warning')),
  evaluator_rpc text not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create unique index if not exists aerc_uniq
  on public.assessment_exam_readiness_checks (school_id, phase, code);

-- =============================================================================
-- 4. RLS — permission-based reads; writes via RPCs
-- =============================================================================

alter table public.grade_scales enable row level security;
create policy grade_scales_read on public.grade_scales for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.grade_scale_bands enable row level security;
create policy bands_read on public.grade_scale_bands for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.assessment_settings enable row level security;
create policy settings_read on public.assessment_settings for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exams enable row level security;
create policy exams_read on public.exams for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_versions enable row level security;
create policy ev_read on public.exam_versions for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_streams enable row level security;
create policy es_read on public.exam_streams for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_subjects enable row level security;
create policy esub_read on public.exam_subjects for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_subject_status enable row level security;
create policy ess_read on public.exam_subject_status for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.marks enable row level security;
create policy marks_read on public.marks for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_reviews enable row level security;
create policy er_read on public.exam_reviews for select
  using (
    (select public.has_permission((select auth.uid()), 'assessment.exam.read'))
    or (select public.has_permission((select auth.uid()), 'assessment.exam.audit.read'))
  );

alter table public.exam_snapshots enable row level security;
create policy esnap_read on public.exam_snapshots for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_comments enable row level security;
create policy ec_read on public.exam_comments for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

alter table public.exam_audit_batches enable row level security;
create policy eab_read on public.exam_audit_batches for select
  using (
    (select public.has_permission((select auth.uid()), 'assessment.exam.audit.read'))
    or marker_profile_id = (select auth.uid())
  );

alter table public.report_card_instances enable row level security;
create policy rci_read on public.report_card_instances for select
  using ((select public.has_permission((select auth.uid()), 'assessment.report_card.read')));

alter table public.assessment_exam_readiness_checks enable row level security;
create policy aerc_read on public.assessment_exam_readiness_checks for select
  using ((select public.has_permission((select auth.uid()), 'assessment.exam.read')));

-- =============================================================================
-- 5. Seed grade scales
-- =============================================================================

do $$
declare
  v_844_id uuid;
  v_cbc_id uuid;
begin
  -- 8-4-4
  select id into v_844_id
  from public.grade_scales
  where name = 'Kenya 8-4-4' and school_id = public.ssa_school_id();

  if v_844_id is null then
    insert into public.grade_scales (name, description, is_default, is_active)
    values ('Kenya 8-4-4', 'Traditional Kenyan grading: A through E, 12 to 1 points', true, true)
    returning id into v_844_id;

    insert into public.grade_scale_bands
      (scale_id, label, min_percentage, max_percentage, points, sort_order) values
      (v_844_id, 'A',  80.00, 100.00, 12, 1),
      (v_844_id, 'A-', 75.00,  79.99, 11, 2),
      (v_844_id, 'B+', 70.00,  74.99, 10, 3),
      (v_844_id, 'B',  65.00,  69.99,  9, 4),
      (v_844_id, 'B-', 60.00,  64.99,  8, 5),
      (v_844_id, 'C+', 55.00,  59.99,  7, 6),
      (v_844_id, 'C',  50.00,  54.99,  6, 7),
      (v_844_id, 'C-', 45.00,  49.99,  5, 8),
      (v_844_id, 'D+', 40.00,  44.99,  4, 9),
      (v_844_id, 'D',  35.00,  39.99,  3, 10),
      (v_844_id, 'D-', 30.00,  34.99,  2, 11),
      (v_844_id, 'E',   0.00,  29.99,  1, 12);
  end if;

  -- CBC 2025
  select id into v_cbc_id
  from public.grade_scales
  where name = 'CBC 2025' and school_id = public.ssa_school_id();

  if v_cbc_id is null then
    insert into public.grade_scales (name, description, is_default, is_active)
    values ('CBC 2025', 'CBC grading: EE1 through BE2, 8 to 1 points', false, true)
    returning id into v_cbc_id;

    insert into public.grade_scale_bands
      (scale_id, label, min_percentage, max_percentage, points, sort_order) values
      (v_cbc_id, 'EE1', 90.00, 100.00, 8, 1),
      (v_cbc_id, 'EE2', 75.00,  89.99, 7, 2),
      (v_cbc_id, 'ME1', 58.00,  74.99, 6, 3),
      (v_cbc_id, 'ME2', 41.00,  57.99, 5, 4),
      (v_cbc_id, 'AE1', 31.00,  40.99, 4, 5),
      (v_cbc_id, 'AE2', 21.00,  30.99, 3, 6),
      (v_cbc_id, 'BE1', 11.00,  20.99, 2, 7),
      (v_cbc_id, 'BE2',  0.00,  10.99, 1, 8);
  end if;

  -- Set default in settings
  update public.assessment_settings
  set default_grade_scale_id = v_844_id
  where id = 1 and default_grade_scale_id is null;
end $$;

-- =============================================================================
-- 6. Seed readiness check definitions
-- =============================================================================

insert into public.assessment_exam_readiness_checks
  (phase, code, label, description, severity, evaluator_rpc) values
  ('close', 'all_classes_assigned_markers',
   'All classes have a marker assigned',
   'Every active stream must have a marker teacher before entry can open.',
   'blocking', 'assessment_eval_all_classes_assigned'),
  ('close', 'all_subjects_configured',
   'All subjects configured',
   'Every (class × subject) must have a configured exam subject row.',
   'blocking', 'assessment_eval_all_subjects_configured'),
  ('open', 'all_marks_submitted',
   'All marks submitted',
   'Every (class × subject) must be submitted or reviewed.',
   'blocking', 'assessment_eval_all_marks_submitted'),
  ('open', 'all_marks_reviewed',
   'All marks reviewed',
   'Every submitted (class × subject) must be reviewed.',
   'blocking', 'assessment_eval_all_marks_reviewed'),
  ('open', 'no_unexplained_zero_marks',
   'No unexplained zero marks',
   'Any zero mark must be either absent or explicitly entered.',
   'warning', 'assessment_eval_no_zero_marks')
on conflict (school_id, phase, code) do nothing;

-- =============================================================================
-- 7. Auto-seed trigger for exams on term creation
-- =============================================================================

create or replace function public.assessment_seed_exams_for_term()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auto_seed     boolean;
  v_term_len_days int;
  v_mid_date      date;
  v_sequence      smallint;
  v_exam_type     text;
  v_exam_name     text;
  v_open_ts       timestamptz;
  v_close_ts      timestamptz;
  v_review_ts     timestamptz;
  v_review_close  timestamptz;
  v_actor         uuid;
begin
  select auto_seed_exams_on_term_create into v_auto_seed
  from public.assessment_settings where id = 1;

  if not coalesce(v_auto_seed, false) then
    return new;
  end if;

  v_term_len_days := new.end_date - new.start_date;
  v_actor := auth.uid();

  for v_sequence in 1..3 loop
    if v_sequence = 1 then
      v_exam_type := 'opener';
      v_exam_name := new.name || ' Opener';
      v_open_ts := (new.start_date + interval '3 days')::timestamptz + time '08:00';
      v_close_ts := (new.start_date + interval '10 days')::timestamptz + time '17:00';
      v_review_ts := (new.start_date + interval '11 days')::timestamptz + time '08:00';
      v_review_close := (new.start_date + interval '14 days')::timestamptz + time '17:00';
    elsif v_sequence = 2 then
      v_exam_type := 'midterm';
      v_exam_name := new.name || ' Midterm';
      v_mid_date := new.start_date + (v_term_len_days / 2);
      v_open_ts := (v_mid_date - interval '2 days')::timestamptz + time '08:00';
      v_close_ts := (v_mid_date + interval '3 days')::timestamptz + time '17:00';
      v_review_ts := (v_mid_date + interval '4 days')::timestamptz + time '08:00';
      v_review_close := (v_mid_date + interval '7 days')::timestamptz + time '17:00';
    else
      if new.sequence = 3 then
        v_exam_type := 'end_of_year';
        v_exam_name := new.name || ' End of Year';
      else
        v_exam_type := 'end_of_term';
        v_exam_name := new.name || ' End of Term';
      end if;
      v_open_ts := (new.end_date - interval '20 days')::timestamptz + time '08:00';
      v_close_ts := (new.end_date - interval '12 days')::timestamptz + time '17:00';
      v_review_ts := (new.end_date - interval '11 days')::timestamptz + time '08:00';
      v_review_close := (new.end_date - interval '7 days')::timestamptz + time '17:00';
    end if;

    insert into public.exams
      (school_id, term_id, year_id, name, exam_type, sequence,
       entry_open_at, entry_close_at, review_open_at, review_close_at,
       status, created_by)
    values
      (new.school_id, new.id, new.year_id, v_exam_name, v_exam_type, v_sequence,
       v_open_ts, v_close_ts, v_review_ts, v_review_close,
       'draft', v_actor)
    on conflict (term_id, sequence) where is_active = true do nothing;
  end loop;

  return new;
end;
$$;

drop trigger if exists assessment_seed_exams_on_term_insert on public.academic_terms;
create trigger assessment_seed_exams_on_term_insert
  after insert on public.academic_terms
  for each row execute function public.assessment_seed_exams_for_term();

-- =============================================================================
-- 8. Helper: current term's current exams
-- =============================================================================

create or replace function public.assessment_get_current_exam()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor       uuid := auth.uid();
  v_term_id     uuid;
  v_exam        jsonb;
begin
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  select id into v_term_id
  from public.academic_terms
  where is_current = true
  limit 1;

  if v_term_id is null then
    return null;
  end if;

  select jsonb_build_object(
    'id', e.id,
    'name', e.name,
    'exam_type', e.exam_type,
    'status', e.status,
    'entry_open_at', e.entry_open_at,
    'entry_close_at', e.entry_close_at
  )
  into v_exam
  from public.exams e
  where e.term_id = v_term_id
    and e.is_active = true
    and e.status not in ('cancelled')
  order by
    case e.status
      when 'entry_open' then 1
      when 'review_in_progress' then 2
      when 'entry_closed' then 3
      when 'scheduled' then 4
      when 'draft' then 5
      when 'published' then 6
      else 7
    end,
    e.entry_open_at desc nulls last
  limit 1;

  return v_exam;
end;
$$;

revoke all on function public.assessment_get_current_exam() from public;
grant execute on function public.assessment_get_current_exam() to authenticated;

-- =============================================================================
-- 9. Grade scale RPCs
-- =============================================================================

create or replace function public.assessment_list_grade_scales()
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
      'id', s.id,
      'name', s.name,
      'description', s.description,
      'is_default', s.is_default,
      'is_active', s.is_active,
      'bands_count',
        (select count(*)::int from public.grade_scale_bands b where b.scale_id = s.id),
      'created_at', s.created_at
    ) order by s.is_default desc, s.name)
    from public.grade_scales s
    where s.is_active = true
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.assessment_list_grade_scales() from public;
grant execute on function public.assessment_list_grade_scales() to authenticated;

create or replace function public.assessment_get_grade_scale(p_id uuid)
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

  return (
    select jsonb_build_object(
      'id', s.id,
      'name', s.name,
      'description', s.description,
      'is_default', s.is_default,
      'is_active', s.is_active,
      'bands', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', b.id,
          'label', b.label,
          'min_percentage', b.min_percentage,
          'max_percentage', b.max_percentage,
          'points', b.points,
          'sort_order', b.sort_order
        ) order by b.sort_order)
        from public.grade_scale_bands b
        where b.scale_id = s.id
      ), '[]'::jsonb)
    )
    from public.grade_scales s
    where s.id = p_id
  );
end;
$$;

revoke all on function public.assessment_get_grade_scale(uuid) from public;
grant execute on function public.assessment_get_grade_scale(uuid) to authenticated;

create or replace function public.assessment_create_grade_scale(
  p_name        text,
  p_description text default null,
  p_bands       jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor     uuid := auth.uid();
  v_id        uuid;
  v_band      record;
  v_prev_max  numeric := 100.00;
  v_min       numeric;
  v_max       numeric;
begin
  if not public.has_permission(v_actor, 'assessment.grade_scale.manage') then
    raise exception 'Missing assessment.grade_scale.manage' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Scale name required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_bands) <> 'array' or jsonb_array_length(p_bands) < 2 then
    raise exception 'At least 2 bands required' using errcode = '22023';
  end if;

  insert into public.grade_scales (name, description, is_default, is_active)
  values (trim(p_name), nullif(trim(p_description), ''), false, true)
  returning id into v_id;

  for v_band in
    select * from jsonb_to_recordset(p_bands) as x(
      label text, min_percentage numeric, max_percentage numeric,
      points smallint, sort_order smallint
    ) order by sort_order
  loop
    v_min := v_band.min_percentage;
    v_max := v_band.max_percentage;
    if v_min >= v_max then
      raise exception 'Band % has invalid range', v_band.label using errcode = '22023';
    end if;

    insert into public.grade_scale_bands
      (scale_id, label, min_percentage, max_percentage, points, sort_order)
    values
      (v_id, v_band.label, v_min, v_max, v_band.points, v_band.sort_order);
  end loop;

  perform public.fn_permission_audit(
    'assessment.grade_scale.created', v_actor, null, 'scale:' || v_id::text,
    jsonb_build_object('name', p_name, 'bands_count', jsonb_array_length(p_bands))
  );

  return v_id;
end;
$$;

revoke all on function public.assessment_create_grade_scale(text, text, jsonb) from public;
grant execute on function public.assessment_create_grade_scale(text, text, jsonb) to authenticated;

create or replace function public.assessment_update_grade_scale(
  p_id          uuid,
  p_name        text,
  p_description text,
  p_bands       jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_band  record;
begin
  if not public.has_permission(v_actor, 'assessment.grade_scale.manage') then
    raise exception 'Missing assessment.grade_scale.manage' using errcode = '42501';
  end if;
  if not exists (select 1 from public.grade_scales where id = p_id) then
    raise exception 'Scale not found' using errcode = '02000';
  end if;
  if jsonb_typeof(p_bands) <> 'array' or jsonb_array_length(p_bands) < 2 then
    raise exception 'At least 2 bands required' using errcode = '22023';
  end if;

  update public.grade_scales set
    name = coalesce(nullif(trim(p_name), ''), name),
    description = case when p_description is not null then nullif(trim(p_description), '') else description end
  where id = p_id;

  delete from public.grade_scale_bands where scale_id = p_id;

  for v_band in
    select * from jsonb_to_recordset(p_bands) as x(
      label text, min_percentage numeric, max_percentage numeric,
      points smallint, sort_order smallint
    ) order by sort_order
  loop
    if v_band.min_percentage >= v_band.max_percentage then
      raise exception 'Band % has invalid range', v_band.label using errcode = '22023';
    end if;
    insert into public.grade_scale_bands
      (scale_id, label, min_percentage, max_percentage, points, sort_order)
    values
      (p_id, v_band.label, v_band.min_percentage, v_band.max_percentage,
       v_band.points, v_band.sort_order);
  end loop;

  perform public.fn_permission_audit(
    'assessment.grade_scale.updated', v_actor, null, 'scale:' || p_id::text,
    jsonb_build_object('name', p_name)
  );
end;
$$;

revoke all on function public.assessment_update_grade_scale(uuid, text, text, jsonb) from public;
grant execute on function public.assessment_update_grade_scale(uuid, text, text, jsonb) to authenticated;

create or replace function public.assessment_set_default_grade_scale(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'assessment.grade_scale.manage') then
    raise exception 'Missing assessment.grade_scale.manage' using errcode = '42501';
  end if;
  if not exists (select 1 from public.grade_scales where id = p_id and is_active = true) then
    raise exception 'Scale not found or inactive' using errcode = '02000';
  end if;

  update public.grade_scales set is_default = false where is_default = true;
  update public.grade_scales set is_default = true where id = p_id;
  update public.assessment_settings set default_grade_scale_id = p_id where id = 1;

  perform public.fn_permission_audit(
    'assessment.grade_scale.set_default', v_actor, null, 'scale:' || p_id::text, '{}'::jsonb
  );
end;
$$;

revoke all on function public.assessment_set_default_grade_scale(uuid) from public;
grant execute on function public.assessment_set_default_grade_scale(uuid) to authenticated;

-- =============================================================================
-- 10. Settings RPCs
-- =============================================================================

create or replace function public.assessment_get_settings()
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

  return (
    select jsonb_build_object(
      'default_grade_scale_id', s.default_grade_scale_id,
      'auto_seed_exams_on_term_create', s.auto_seed_exams_on_term_create,
      'default_max_marks_per_subject', s.default_max_marks_per_subject,
      'entry_open_lead_days', s.entry_open_lead_days,
      'entry_close_lead_days', s.entry_close_lead_days,
      'review_open_lead_days', s.review_open_lead_days,
      'publish_requires_all_reviews', s.publish_requires_all_reviews
    )
    from public.assessment_settings s
    where s.id = 1
  );
end;
$$;

revoke all on function public.assessment_get_settings() from public;
grant execute on function public.assessment_get_settings() to authenticated;

create or replace function public.assessment_update_settings(p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'assessment.grade_scale.manage') then
    raise exception 'Missing assessment.grade_scale.manage' using errcode = '42501';
  end if;

  update public.assessment_settings set
    auto_seed_exams_on_term_create = coalesce(
      (p_patch->>'auto_seed_exams_on_term_create')::boolean,
      auto_seed_exams_on_term_create
    ),
    default_max_marks_per_subject = coalesce(
      (p_patch->>'default_max_marks_per_subject')::smallint,
      default_max_marks_per_subject
    ),
    publish_requires_all_reviews = coalesce(
      (p_patch->>'publish_requires_all_reviews')::boolean,
      publish_requires_all_reviews
    )
  where id = 1;

  perform public.fn_permission_audit(
    'assessment.settings.updated', v_actor, null, 'settings:1',
    jsonb_build_object('patch_keys', (select jsonb_agg(k) from jsonb_object_keys(p_patch) k))
  );
end;
$$;

revoke all on function public.assessment_update_settings(jsonb) from public;
grant execute on function public.assessment_update_settings(jsonb) to authenticated;

-- =============================================================================
-- 11. Exam RPCs
-- =============================================================================

create or replace function public.assessment_list_exams(
  p_year_id   uuid    default null,
  p_term_id   uuid    default null,
  p_exam_type text    default null,
  p_status    text    default null,
  p_include_inactive boolean default false,
  p_limit     int     default 100,
  p_offset    int     default 0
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
  if not public.has_permission(v_actor, 'assessment.exam.read') then
    raise exception 'Missing assessment.exam.read' using errcode = '42501';
  end if;

  with base as (
    select
      e.id, e.name, e.exam_type, e.sequence, e.status,
      e.entry_open_at, e.entry_close_at, e.review_open_at, e.review_close_at,
      e.is_active, e.created_at,
      t.id as term_id, t.name as term_name, t.sequence as term_sequence,
      y.id as year_id, y.name as year_name,
      e.current_version_id,
      (select count(*)::int from public.exam_versions ev where ev.exam_id = e.id) as versions_count,
      (select count(*)::int from public.exam_streams es where es.exam_id = e.id) as streams_count,
      (select count(*)::int from public.exam_streams es
       where es.exam_id = e.id and es.marker_profile_id is not null) as markers_assigned_count
    from public.exams e
    join public.academic_terms t on t.id = e.term_id
    join public.academic_years y on y.id = e.year_id
    where (p_include_inactive or e.is_active = true)
      and (p_year_id is null or e.year_id = p_year_id)
      and (p_term_id is null or e.term_id = p_term_id)
      and (p_exam_type is null or p_exam_type = '' or e.exam_type = p_exam_type)
      and (p_status is null or p_status = '' or e.status = p_status)
  )
  select
    count(*)::int,
    coalesce(jsonb_agg(row_to_json(b.*)
      order by b.year_name desc, b.term_sequence, b.sequence), '[]'::jsonb)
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

revoke all on function public.assessment_list_exams(uuid, uuid, text, text, boolean, int, int) from public;
grant execute on function public.assessment_list_exams(uuid, uuid, text, text, boolean, int, int) to authenticated;

create or replace function public.assessment_get_exam(p_id uuid)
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

  return (
    select jsonb_build_object(
      'id', e.id,
      'name', e.name,
      'exam_type', e.exam_type,
      'sequence', e.sequence,
      'status', e.status,
      'entry_open_at', e.entry_open_at,
      'entry_close_at', e.entry_close_at,
      'review_open_at', e.review_open_at,
      'review_close_at', e.review_close_at,
      'is_active', e.is_active,
      'deactivated_at', e.deactivated_at,
      'deactivation_reason', e.deactivation_reason,
      'created_at', e.created_at,
      'updated_at', e.updated_at,
      'term', jsonb_build_object('id', t.id, 'name', t.name, 'sequence', t.sequence),
      'year', jsonb_build_object('id', y.id, 'name', y.name),
      'current_version', case when e.current_version_id is null then null
        else (
          select jsonb_build_object(
            'id', ev.id,
            'version_number', ev.version_number,
            'published_at', ev.published_at
          )
          from public.exam_versions ev where ev.id = e.current_version_id
        ) end,
      'versions_count', (select count(*)::int from public.exam_versions ev where ev.exam_id = e.id),
      'streams_count', (select count(*)::int from public.exam_streams es where es.exam_id = e.id),
      'markers_assigned_count', (
        select count(*)::int from public.exam_streams es
        where es.exam_id = e.id and es.marker_profile_id is not null
      )
    )
    from public.exams e
    join public.academic_terms t on t.id = e.term_id
    join public.academic_years y on y.id = e.year_id
    where e.id = p_id
  );
end;
$$;

revoke all on function public.assessment_get_exam(uuid) from public;
grant execute on function public.assessment_get_exam(uuid) to authenticated;

create or replace function public.assessment_create_exam(
  p_term_id   uuid,
  p_name      text,
  p_exam_type text,
  p_sequence  smallint
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
  v_year  uuid;
begin
  if not public.has_permission(v_actor, 'assessment.exam.create') then
    raise exception 'Missing assessment.exam.create' using errcode = '42501';
  end if;
  if p_exam_type not in ('opener','midterm','end_of_term','end_of_year') then
    raise exception 'Invalid exam type' using errcode = '22023';
  end if;
  if p_sequence < 1 or p_sequence > 10 then
    raise exception 'Sequence must be 1–10' using errcode = '22023';
  end if;

  select year_id into v_year from public.academic_terms where id = p_term_id;
  if v_year is null then
    raise exception 'Term not found' using errcode = '02000';
  end if;

  insert into public.exams
    (term_id, year_id, name, exam_type, sequence, status, created_by)
  values
    (p_term_id, v_year, trim(p_name), p_exam_type, p_sequence, 'draft', v_actor)
  returning id into v_id;

  perform public.fn_permission_audit(
    'assessment.exam.created', v_actor, null, 'exam:' || v_id::text,
    jsonb_build_object('name', p_name, 'type', p_exam_type)
  );

  perform pg_notify(
    'assessment_events',
    jsonb_build_object('kind','exam.created','exam_id',v_id)::text
  );

  return v_id;
end;
$$;

revoke all on function public.assessment_create_exam(uuid, text, text, smallint) from public;
grant execute on function public.assessment_create_exam(uuid, text, text, smallint) to authenticated;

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
      then nullif(p_patch->>'review_close_at','')::timestamptz else review_close_at end,
    status = case when p_patch ? 'status' then p_patch->>'status' else status end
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

revoke all on function public.assessment_update_exam(uuid, jsonb) from public;
grant execute on function public.assessment_update_exam(uuid, jsonb) to authenticated;

create or replace function public.assessment_deactivate_exam(
  p_id     uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'assessment.exam.deactivate') then
    raise exception 'Missing assessment.exam.deactivate' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
  end if;

  update public.exams
  set is_active = false,
      deactivated_at = now(),
      deactivated_by = v_actor,
      deactivation_reason = p_reason
  where id = p_id and is_active = true;

  perform public.fn_permission_audit(
    'assessment.exam.deactivated', v_actor, null, 'exam:' || p_id::text,
    jsonb_build_object('reason', p_reason)
  );
end;
$$;

revoke all on function public.assessment_deactivate_exam(uuid, text) from public;
grant execute on function public.assessment_deactivate_exam(uuid, text) to authenticated;

create or replace function public.assessment_reactivate_exam(
  p_id     uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if not public.has_permission(v_actor, 'assessment.exam.deactivate') then
    raise exception 'Missing assessment.exam.deactivate' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) < 10 then
    raise exception 'Reason required (>= 10 chars)' using errcode = '22023';
  end if;

  update public.exams
  set is_active = true,
      deactivated_at = null,
      deactivated_by = null,
      deactivation_reason = null
  where id = p_id and is_active = false;

  perform public.fn_permission_audit(
    'assessment.exam.reactivated', v_actor, null, 'exam:' || p_id::text,
    jsonb_build_object('reason', p_reason)
  );
end;
$$;

revoke all on function public.assessment_reactivate_exam(uuid, text) from public;
grant execute on function public.assessment_reactivate_exam(uuid, text) to authenticated;

-- =============================================================================
-- 12. Realtime
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'exams'
  ) then
    alter publication supabase_realtime add table public.exams;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'exam_subject_status'
  ) then
    alter publication supabase_realtime add table public.exam_subject_status;
  end if;
end $$;