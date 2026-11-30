import type { StudentGender, StudentStatus } from './types';
import type { GuardianRelationship } from './types';
import type { EmploymentType } from './types';

export const STUDENT_STATUSES: StudentStatus[] = [
  'active',
  'suspended',
  'graduated',
  'transferred',
  'withdrawn',
  'expelled',
];

export const EXIT_STATUSES: StudentStatus[] = ['graduated', 'transferred', 'withdrawn', 'expelled'];

export const STATUS_LABELS: Record<StudentStatus, string> = {
  active: 'Active',
  suspended: 'Suspended',
  graduated: 'Graduated',
  transferred: 'Transferred',
  withdrawn: 'Withdrawn',
  expelled: 'Expelled',
};

export const STATUS_TONES: Record<
  StudentStatus,
  'success' | 'warning' | 'danger' | 'neutral' | 'draft'
> = {
  active: 'success',
  suspended: 'warning',
  graduated: 'neutral',
  transferred: 'neutral',
  withdrawn: 'draft',
  expelled: 'danger',
};

export const GENDER_LABELS: Record<StudentGender, string> = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
  unspecified: 'Unspecified',
};

export const GUARDIAN_RELATIONSHIPS: GuardianRelationship[] = [
  'father',
  'mother',
  'guardian',
  'sponsor',
  'sibling',
  'other',
];

export const RELATIONSHIP_LABELS: Record<GuardianRelationship, string> = {
  father: 'Father',
  mother: 'Mother',
  guardian: 'Guardian',
  sponsor: 'Sponsor',
  sibling: 'Sibling',
  other: 'Other',
};

// Staff constants

export const EMPLOYMENT_TYPES: EmploymentType[] = ['permanent', 'contract', 'casual', 'intern'];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  permanent: 'Permanent',
  contract: 'Contract',
  casual: 'Casual',
  intern: 'Intern',
};

export function isExited(status: StudentStatus): boolean {
  return EXIT_STATUSES.includes(status);
}

export function formatStreamName(
  gradeName: string | null | undefined,
  streamName: string | null | undefined,
): string | null {
  const grade = gradeName?.trim();
  const stream = streamName?.trim();
  if (!stream) return null;
  if (!grade || !stream.startsWith(grade)) return stream;

  const suffix = stream.slice(grade.length);
  if (!suffix) return null;
  if (!/^[\s·–—-]/.test(suffix)) return stream;

  return suffix.replace(/^[\s·–—-]+/, '').trim() || null;
}

export function formatStreamLabel(
  gradeName: string | null | undefined,
  streamName: string | null | undefined,
): string | null {
  const grade = gradeName?.trim();
  const stream = formatStreamName(grade, streamName);
  return [grade, stream].filter(Boolean).join(' · ') || null;
}

export function ageFromDob(dobIso: string): number {
  const dob = new Date(dobIso);
  const now = new Date();
  let years = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    years -= 1;
  }
  return years;
}
