-- 0004_permission_seed.sql — Generated. Do not edit by hand.
-- Source: frontend/src/foundation/permissions/catalog.ts + roles.ts

-- =============================================================================
-- Permissions catalog
-- =============================================================================

insert into public.permissions (code, domain, scope_kind, description) values
  ('identity.user.read', 'identity', 'global', 'Read user profiles'),
  ('identity.user.create', 'identity', 'global', 'Create user accounts'),
  ('identity.user.update', 'identity', 'global', 'Update user profiles'),
  ('identity.user.disable', 'identity', 'global', 'Disable user accounts'),
  ('identity.user.impersonate', 'identity', 'global', 'Impersonate another user'),
  ('identity.role.read', 'identity', 'global', 'Read roles'),
  ('identity.role.manage', 'identity', 'global', 'Create and edit roles'),
  ('identity.permission.read', 'identity', 'global', 'Read permission grants and revokes'),
  ('identity.permission.grant', 'identity', 'global', 'Grant a permission to a user'),
  ('identity.permission.revoke', 'identity', 'global', 'Revoke a permission from a user'),
  ('identity.session.revoke_others', 'identity', 'global', 'Revoke other sessions'),
  ('identity.audit.read', 'identity', 'global', 'Read the audit log'),
  ('identity.school_profile.read', 'identity', 'global', 'Read school profile'),
  ('identity.school_profile.manage', 'identity', 'global', 'Edit school profile'),

  ('academic.year.read', 'academic', 'global', 'Read academic years'),
  ('academic.year.manage', 'academic', 'global', 'Manage academic years'),
  ('academic.term.read', 'academic', 'global', 'Read terms'),
  ('academic.term.manage', 'academic', 'global', 'Manage terms'),
  ('academic.term.close', 'academic', 'global', 'Close a term'),
  ('academic.promotion.plan', 'academic', 'global', 'Plan promotions'),
  ('academic.promotion.execute', 'academic', 'global', 'Execute promotions'),
  ('academic.calendar.read', 'academic', 'global', 'Read calendar events'),
  ('academic.calendar.manage', 'academic', 'global', 'Manage calendar events'),
  ('academic.stream.read', 'academic', 'global', 'Read streams'),
  ('academic.stream.manage', 'academic', 'global', 'Manage streams'),
  ('academic.grade.read', 'academic', 'global', 'Read grade levels'),

  ('people.student.read', 'people', 'global', 'Read students'),
  ('people.student.create', 'people', 'global', 'Create students'),
  ('people.student.update', 'people', 'global', 'Update students'),
  ('people.student.transfer_stream', 'people', 'global', 'Transfer a student between streams'),
  ('people.student.change_status', 'people', 'global', 'Change student status'),
  ('people.student.import', 'people', 'global', 'Bulk import students'),
  ('people.student.export', 'people', 'global', 'Export students'),
  ('people.guardian.read', 'people', 'global', 'Read guardians'),
  ('people.guardian.link', 'people', 'global', 'Link a guardian to a student'),
  ('people.guardian.unlink', 'people', 'global', 'Unlink a guardian'),
  ('people.staff.read', 'people', 'global', 'Read staff'),
  ('people.staff.create', 'people', 'global', 'Create staff'),
  ('people.staff.update', 'people', 'global', 'Update staff'),

  ('teaching.subject.read', 'teaching', 'global', 'Read subjects'),
  ('teaching.subject.create', 'teaching', 'global', 'Create subjects'),
  ('teaching.allocation.read', 'teaching', 'global', 'Read allocations'),
  ('teaching.allocation.manage', 'teaching', 'global', 'Manage allocations'),
  ('teaching.timetable.read', 'teaching', 'global', 'Read timetable'),
  ('teaching.timetable.generate', 'teaching', 'global', 'Generate timetable draft'),
  ('teaching.timetable.publish', 'teaching', 'global', 'Publish timetable'),
  ('teaching.timetable.amend', 'teaching', 'global', 'Amend timetable'),
  ('teaching.workload.read', 'teaching', 'global', 'Read teacher workload'),

  ('assessment.exam.read', 'assessment', 'global', 'Read exams'),
  ('assessment.exam.create', 'assessment', 'global', 'Create exams'),
  ('assessment.exam.schedule', 'assessment', 'global', 'Schedule exams'),
  ('assessment.exam.enter_marks', 'assessment', 'global', 'Enter exam marks'),
  ('assessment.exam.submit_marks', 'assessment', 'global', 'Submit marks for review'),
  ('assessment.exam.review_marks', 'assessment', 'global', 'Review marks'),
  ('assessment.exam.publish', 'assessment', 'global', 'Publish results'),
  ('assessment.exam.close_window', 'assessment', 'global', 'Close the marks entry window'),
  ('assessment.exam.delete', 'assessment', 'global', 'Delete a draft exam'),
  ('assessment.custom.read', 'assessment', 'global', 'Read custom assessments'),
  ('assessment.custom.create', 'assessment', 'global', 'Create custom assessments'),
  ('assessment.report_card.read', 'assessment', 'global', 'Read report cards'),
  ('assessment.report_card.generate', 'assessment', 'global', 'Generate report cards'),
  ('assessment.report_card.publish', 'assessment', 'global', 'Publish report cards'),
  ('assessment.snapshot.read', 'assessment', 'global', 'Read exam snapshots'),

  ('attendance.register.read', 'attendance', 'stream', 'Read registers'),
  ('attendance.register.open', 'attendance', 'stream', 'Open a register'),
  ('attendance.register.save', 'attendance', 'stream', 'Save a register batch'),
  ('attendance.register.submit', 'attendance', 'stream', 'Submit a register'),
  ('attendance.register.reopen', 'attendance', 'global', 'Reopen a submitted register'),
  ('attendance.aggregate.read', 'attendance', 'global', 'Read attendance aggregates'),
  ('attendance.snapshot.read', 'attendance', 'global', 'Read attendance snapshots'),
  ('attendance.snapshot.publish', 'attendance', 'global', 'Publish a term attendance snapshot'),
  ('attendance.audit.read', 'attendance', 'global', 'Read attendance audit log'),

  ('supplementary.program.read', 'supplementary', 'global', 'Read supplementary programs'),
  ('supplementary.program.manage', 'supplementary', 'global', 'Manage supplementary programs'),
  ('supplementary.enrollment.read', 'supplementary', 'global', 'Read supplementary enrolments'),
  ('supplementary.enrollment.manage', 'supplementary', 'global', 'Manage supplementary enrolments'),
  ('supplementary.session.read', 'supplementary', 'global', 'Read supplementary sessions'),
  ('supplementary.session.open', 'supplementary', 'global', 'Open a supplementary session'),
  ('supplementary.session.save', 'supplementary', 'global', 'Save supplementary attendance'),
  ('supplementary.session.cancel', 'supplementary', 'global', 'Cancel a supplementary session'),
  ('supplementary.payment.record', 'supplementary', 'global', 'Record a supplementary payment'),
  ('supplementary.payment.confirm', 'supplementary', 'global', 'Confirm a supplementary payment'),
  ('supplementary.payment.reject', 'supplementary', 'global', 'Reject a supplementary payment'),
  ('supplementary.split.record', 'supplementary', 'global', 'Record a pool split'),
  ('supplementary.waive.apply', 'supplementary', 'global', 'Apply a waive'),
  ('supplementary.waive.remove', 'supplementary', 'global', 'Remove a waive'),
  ('supplementary.activity.read', 'supplementary', 'global', 'Read activities'),
  ('supplementary.activity.create', 'supplementary', 'global', 'Create an activity'),
  ('supplementary.activity.participant.manage', 'supplementary', 'global', 'Manage activity participants'),
  ('supplementary.activity.payment.record', 'supplementary', 'global', 'Record an activity payment'),
  ('supplementary.activity.refund', 'supplementary', 'global', 'Refund an activity payment'),
  ('supplementary.balance.read', 'supplementary', 'global', 'Read pool balances'),
  ('supplementary.rollover.execute', 'supplementary', 'global', 'Roll over balances'),
  ('supplementary.audit.read', 'supplementary', 'global', 'Read supplementary audit log'),

  ('finance.vote_head.read', 'finance', 'global', 'Read vote heads'),
  ('finance.vote_head.manage', 'finance', 'global', 'Manage vote heads'),
  ('finance.bank_account.read', 'finance', 'global', 'Read bank accounts'),
  ('finance.bank_account.manage', 'finance', 'global', 'Manage bank accounts'),
  ('finance.structure.read', 'finance', 'global', 'Read fee structures'),
  ('finance.structure.manage', 'finance', 'global', 'Manage fee structures'),
  ('finance.discount.read', 'finance', 'global', 'Read discounts'),
  ('finance.discount.manage', 'finance', 'global', 'Manage discounts'),
  ('finance.invoice.read', 'finance', 'global', 'Read invoices'),
  ('finance.invoice.create', 'finance', 'global', 'Create invoices'),
  ('finance.invoice.cancel', 'finance', 'global', 'Cancel an invoice'),
  ('finance.invoice.generate_term', 'finance', 'global', 'Generate term invoices'),
  ('finance.payment.read', 'finance', 'global', 'Read payments'),
  ('finance.payment.record', 'finance', 'global', 'Record a payment'),
  ('finance.payment.confirm', 'finance', 'global', 'Confirm a payment'),
  ('finance.payment.refund', 'finance', 'global', 'Refund a payment'),
  ('finance.write_off.create', 'finance', 'global', 'Write off a balance'),
  ('finance.opening_balance.apply', 'finance', 'global', 'Apply an opening balance'),
  ('finance.adjustment.apply', 'finance', 'global', 'Apply a ledger adjustment'),
  ('finance.statement.read', 'finance', 'global', 'Read fee statements'),
  ('finance.statement.export', 'finance', 'global', 'Export fee statements'),
  ('finance.rollover.execute', 'finance', 'global', 'Roll over balances'),
  ('finance.audit.read', 'finance', 'global', 'Read finance audit log'),
  ('finance.kpi.read', 'finance', 'global', 'Read finance KPIs'),

  ('communication.announcement.read', 'communication', 'global', 'Read announcements'),
  ('communication.announcement.create', 'communication', 'global', 'Create announcements'),
  ('communication.announcement.edit', 'communication', 'global', 'Edit announcements'),
  ('communication.announcement.send', 'communication', 'global', 'Send announcements'),
  ('communication.announcement.withdraw', 'communication', 'global', 'Withdraw announcements'),
  ('communication.announcement.audience.resolve', 'communication', 'global', 'Resolve announcement audience'),
  ('communication.channel.read', 'communication', 'global', 'Read channels'),
  ('communication.channel.manage', 'communication', 'global', 'Manage channels'),
  ('communication.channel.member.manage', 'communication', 'global', 'Manage channel membership'),
  ('communication.message.read', 'communication', 'global', 'Read messages'),
  ('communication.message.send', 'communication', 'global', 'Send messages'),
  ('communication.message.edit', 'communication', 'global', 'Edit own messages'),
  ('communication.message.delete_own', 'communication', 'global', 'Delete own messages'),
  ('communication.message.delete_any', 'communication', 'global', 'Delete any message'),
  ('communication.dm.create', 'communication', 'global', 'Start a direct conversation'),
  ('communication.attachment.upload', 'communication', 'global', 'Upload attachments'),
  ('communication.audit.read', 'communication', 'global', 'Read communication audit log'),

  ('operations.asset.read', 'operations', 'global', 'Read assets'),
  ('operations.asset.manage', 'operations', 'global', 'Manage assets'),
  ('operations.library.read', 'operations', 'global', 'Read library'),
  ('operations.library.manage', 'operations', 'global', 'Manage library'),
  ('operations.stock.read', 'operations', 'global', 'Read stock'),
  ('operations.stock.manage', 'operations', 'global', 'Manage stock'),

  ('analytics.dashboard.read', 'analytics', 'global', 'Read dashboards'),
  ('analytics.dashboard.create', 'analytics', 'global', 'Create dashboards'),
  ('analytics.report.export', 'analytics', 'global', 'Export analytic reports'),
  ('analytics.kpi.read_all', 'analytics', 'global', 'Read cross-domain KPIs'),

  ('settings.general.read', 'settings', 'global', 'Read general settings'),
  ('settings.general.manage', 'settings', 'global', 'Manage general settings'),
  ('settings.branding.manage', 'settings', 'global', 'Manage school branding'),
  ('settings.notification.manage', 'settings', 'global', 'Manage notification settings'),
  ('settings.audit.read', 'settings', 'global', 'Read settings audit log'),

  ('foundation.document.print', 'foundation', 'global', 'Print documents'),
  ('foundation.document.export', 'foundation', 'global', 'Export documents'),
  ('foundation.import.execute', 'foundation', 'global', 'Execute bulk imports'),
  ('foundation.job.read', 'foundation', 'global', 'Read background jobs'),
  ('foundation.job.retry', 'foundation', 'global', 'Retry failed jobs'),
  ('foundation.offline.manage', 'foundation', 'global', 'Manage others'' offline queues'),
  ('foundation.health.read', 'foundation', 'global', 'Read the health dashboard')
on conflict (code) do nothing;

-- =============================================================================
-- System roles
-- =============================================================================

insert into public.roles (code, name, is_system) values
  ('super_admin',     'Super Administrator',  true),
  ('principal',       'Principal',            true),
  ('deputy',          'Deputy Principal',     true),
  ('bursar',          'Bursar',               true),
  ('class_teacher',   'Class Teacher',        true),
  ('subject_teacher', 'Subject Teacher',      true),
  ('guardian',        'Guardian',             true),
  ('student',         'Student',              true),
  ('staff',           'Staff',                true)
on conflict (school_id, code) do nothing;

-- =============================================================================
-- Role → permission bundles
-- super_admin is special-cased in has_permission() — no explicit grant needed.
-- =============================================================================

-- Principal: everything except impersonate / permission.grant / permission.revoke
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'principal'
  and p.code not in (
    'identity.user.impersonate',
    'identity.permission.grant',
    'identity.permission.revoke'
  )
on conflict do nothing;

-- Deputy: reads across everything; write on academic, attendance, assessment, communication
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'deputy'
  and (
    p.code like 'identity.%.read'
    or p.code like 'academic.%.read'
    or p.code like 'people.%.read'
    or p.code like 'teaching.%.read'
    or p.code like 'assessment.%.read'
    or p.code like 'attendance.%.read'
    or p.code like 'supplementary.%.read'
    or p.code like 'finance.%.read'
    or p.code like 'communication.%.read'
    or p.code like 'analytics.%.read'
    or p.code like 'settings.%.read'
    or p.code like 'foundation.%.read'
    or p.code in (
      'academic.term.manage',
      'academic.calendar.manage',
      'academic.stream.manage',
      'attendance.register.reopen',
      'assessment.exam.review_marks',
      'communication.announcement.create',
      'communication.announcement.send',
      'communication.channel.manage'
    )
  )
on conflict do nothing;

-- Bursar: finance + supplementary, minus high-stakes
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'bursar'
  and (
    p.code like 'finance.%'
    or p.code like 'supplementary.%'
    or p.code in ('people.student.read', 'people.staff.read', 'academic.term.read')
  )
  and p.code not in (
    'finance.payment.confirm',
    'finance.write_off.create',
    'finance.rollover.execute',
    'finance.invoice.cancel',
    'supplementary.rollover.execute'
  )
on conflict do nothing;

-- Class teacher: read own stream, write attendance + marks for own stream, message own channel
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'class_teacher'
  and p.code in (
    'identity.user.read',
    'academic.term.read', 'academic.stream.read', 'academic.grade.read', 'academic.calendar.read',
    'people.student.read', 'people.guardian.read',
    'teaching.subject.read', 'teaching.allocation.read', 'teaching.timetable.read', 'teaching.workload.read',
    'assessment.exam.read', 'assessment.exam.enter_marks', 'assessment.exam.submit_marks',
    'assessment.custom.read', 'assessment.custom.create',
    'assessment.report_card.read',
    'attendance.register.read', 'attendance.register.open',
    'attendance.register.save', 'attendance.register.submit',
    'attendance.aggregate.read',
    'communication.channel.read', 'communication.message.read', 'communication.message.send',
    'communication.announcement.read',
    'foundation.document.print'
  )
on conflict do nothing;

-- Subject teacher: read own allocation, write marks for own subjects
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'subject_teacher'
  and p.code in (
    'identity.user.read',
    'academic.term.read', 'academic.stream.read', 'academic.grade.read', 'academic.calendar.read',
    'people.student.read',
    'teaching.subject.read', 'teaching.allocation.read', 'teaching.timetable.read', 'teaching.workload.read',
    'assessment.exam.read', 'assessment.exam.enter_marks', 'assessment.exam.submit_marks',
    'assessment.custom.read',
    'attendance.register.read',
    'communication.channel.read', 'communication.message.read', 'communication.message.send',
    'communication.announcement.read'
  )
on conflict do nothing;

-- Guardian: read-only on own children's data
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'guardian'
  and p.code in (
    'academic.term.read', 'academic.stream.read', 'academic.grade.read', 'academic.calendar.read',
    'people.student.read',
    'assessment.report_card.read',
    'attendance.aggregate.read', 'attendance.snapshot.read',
    'finance.invoice.read', 'finance.payment.read', 'finance.statement.read',
    'supplementary.session.read', 'supplementary.balance.read',
    'communication.channel.read', 'communication.message.read', 'communication.announcement.read'
  )
on conflict do nothing;

-- Student: read-only on own data
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'student'
  and p.code in (
    'academic.term.read', 'academic.stream.read', 'academic.grade.read', 'academic.calendar.read',
    'teaching.timetable.read',
    'assessment.report_card.read',
    'attendance.aggregate.read',
    'communication.channel.read', 'communication.message.read', 'communication.message.send',
    'communication.announcement.read'
  )
on conflict do nothing;

-- Staff: read general school data only
insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r, public.permissions p
where r.code = 'staff'
  and p.code in (
    'identity.user.read',
    'academic.term.read', 'academic.stream.read', 'academic.grade.read', 'academic.calendar.read',
    'people.staff.read',
    'teaching.subject.read', 'teaching.timetable.read',
    'communication.channel.read', 'communication.message.read', 'communication.announcement.read'
  )
on conflict do nothing;