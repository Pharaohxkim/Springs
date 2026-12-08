/**
 * Permission catalog — source of truth for the frontend and the SQL seed.
 * Regenerate the SQL seed with `npm run gen:permission-seed` after edits.
 * Mirrors A2 §Full catalog v0.
 */

export type ScopeKind = 'global' | 'stream' | 'subject' | 'self';

const DOMAINS = {
  identity: [
    'user.read',
    'user.create',
    'user.update',
    'user.disable',
    'user.impersonate',
    'role.read',
    'role.manage',
    'permission.read',
    'permission.grant',
    'permission.revoke',
    'session.revoke_others',
    'audit.read',
    'school_profile.read',
    'school_profile.manage',
  ],
  academic: [
    'year.read',
    'year.manage',
    'term.read',
    'term.manage',
    'term.close',
    'promotion.plan',
    'promotion.execute',
    'calendar.read',
    'calendar.manage',
    'stream.read',
    'stream.manage',
    'grade.read',
  ],
  people: [
    'student.read',
    'student.profile.read',
    'student.medical.read',
    'student.account_link',
    'student.create',
    'student.update',
    'student.transfer_stream',
    'student.change_status',
    'student.import',
    'student.export',
    'guardian.read',
    'guardian.create',
    'guardian.update',
    'guardian.link',
    'guardian.account_link',
    'guardian.unlink',
    'staff.read',
    'staff.create',
    'staff.update',
    'staff.deactivate',
  ],
  teaching: [
    'subject.read',
    'subject.read_all',
    'subject.create',
    'subject.update',
    'subject.deactivate',
    'allocation.read',
    'allocation.manage',
    'allocation.substitute',
    'timetable.read',
    'timetable.read_all',
    'timetable.generate',
    'timetable.publish',
    'timetable.amend',
    'workload.read',
    'workload.read_all',
  ],
  assessment: [
    'exam.read',
    'exam.create',
    'exam.schedule',
    'exam.enter_marks',
    'exam.submit_marks',
    'exam.review_marks',
    'exam.publish',
    'exam.close_window',
    'exam.delete',
    'custom.read',
    'custom.create',
    'report_card.read',
    'report_card.generate',
    'report_card.publish',
    'snapshot.read',
  ],
  attendance: [
    'register.read',
    'register.open',
    'register.save',
    'register.submit',
    'register.reopen',
    'aggregate.read',
    'snapshot.read',
    'snapshot.publish',
    'audit.read',
  ],
  supplementary: [
    'program.read',
    'program.manage',
    'enrollment.read',
    'enrollment.manage',
    'session.read',
    'session.open',
    'session.save',
    'session.cancel',
    'payment.record',
    'payment.confirm',
    'payment.reject',
    'split.record',
    'waive.apply',
    'waive.remove',
    'activity.read',
    'activity.create',
    'activity.participant.manage',
    'activity.payment.record',
    'activity.refund',
    'balance.read',
    'rollover.execute',
    'audit.read',
  ],
  finance: [
    'vote_head.read',
    'vote_head.manage',
    'bank_account.read',
    'bank_account.manage',
    'structure.read',
    'structure.manage',
    'discount.read',
    'discount.manage',
    'invoice.read',
    'invoice.create',
    'invoice.cancel',
    'invoice.generate_term',
    'payment.read',
    'payment.record',
    'payment.confirm',
    'payment.refund',
    'write_off.create',
    'opening_balance.apply',
    'adjustment.apply',
    'statement.read',
    'statement.export',
    'rollover.execute',
    'audit.read',
    'kpi.read',
  ],
  communication: [
    'announcement.read',
    'announcement.create',
    'announcement.edit',
    'announcement.send',
    'announcement.withdraw',
    'announcement.audience.resolve',
    'channel.read',
    'channel.manage',
    'channel.member.manage',
    'message.read',
    'message.send',
    'message.edit',
    'message.delete_own',
    'message.delete_any',
    'dm.create',
    'attachment.upload',
    'audit.read',
  ],
  operations: [
    'asset.read',
    'asset.manage',
    'library.read',
    'library.manage',
    'stock.read',
    'stock.manage',
  ],
  analytics: ['dashboard.read', 'dashboard.create', 'report.export', 'kpi.read_all'],
  settings: [
    'general.read',
    'general.manage',
    'branding.manage',
    'notification.manage',
    'audit.read',
  ],
  foundation: [
    'document.print',
    'document.export',
    'import.execute',
    'job.read',
    'job.retry',
    'offline.manage',
    'health.read',
    'notification.emit',
  ],
} as const;

type Domain = keyof typeof DOMAINS;
type ActionsFor<D extends Domain> = (typeof DOMAINS)[D][number];

export type Permission = {
  [D in Domain]: `${D}.${ActionsFor<D>}`;
}[Domain];

/** Scoped permissions override the global default. Everything else is global. */
export const SCOPED_PERMISSIONS: Partial<Record<Permission, ScopeKind>> = {
  'attendance.register.read': 'stream',
  'attendance.register.open': 'stream',
  'attendance.register.save': 'stream',
  'attendance.register.submit': 'stream',
  'assessment.exam.enter_marks': 'subject',
  'assessment.exam.submit_marks': 'subject',
  'assessment.exam.review_marks': 'subject',
  'teaching.allocation.read': 'stream',
  'teaching.timetable.read': 'stream',
};

export interface PermissionDef {
  code: Permission;
  domain: Domain;
  scope_kind: ScopeKind;
  description: string;
}

/**
 * Derived flat array — consumed by the seed generator and the <Can> wrapper.
 * Description defaults to the dotted path; override specific ones below.
 */
const DESCRIPTIONS: Partial<Record<Permission, string>> = {
  'identity.permission.grant': 'Grant a permission to a user',
  'people.student.profile.read': 'Read detailed student profiles',
  'people.student.medical.read': 'Read student medical alerts and notes',
  'people.staff.deactivate': 'Deactivate or reactivate a staff record',
  'people.guardian.account_link': 'Link an Identity account to a guardian record',
  'people.student.account_link': 'Link an Identity account to a student record',
  'teaching.subject.read_all': 'Read the full school subject catalog',
  'teaching.timetable.read_all': 'Read school-wide timetable configuration and status',
  'finance.payment.confirm': 'Confirm a payment',
  'attendance.register.submit': 'Submit a register',
};

export const ALL_PERMISSIONS: PermissionDef[] = (
  Object.entries(DOMAINS) as [Domain, readonly string[]][]
).flatMap(([domain, actions]) =>
  actions.map((action) => {
    const code = `${domain}.${action}` as Permission;
    return {
      code,
      domain,
      scope_kind: SCOPED_PERMISSIONS[code] ?? 'global',
      description: DESCRIPTIONS[code] ?? code,
    };
  }),
);

export const PERMISSIONS = ALL_PERMISSIONS.reduce<Record<Permission, PermissionDef>>(
  (acc, def) => {
    acc[def.code] = def;
    return acc;
  },
  {} as Record<Permission, PermissionDef>,
);

export function isPermission(value: string): value is Permission {
  return value in PERMISSIONS;
}
