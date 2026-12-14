import type { RegisterStatus } from './types';

export const STATUS_LABELS: Record<string, string> = {
  present: 'Present',
  absent: 'Absent',
  late: 'Late',
};

export const STATUS_SHORT: Record<string, string> = {
  present: 'P',
  absent: 'A',
  late: 'L',
};

export const REGISTER_STATUS_LABELS: Record<RegisterStatus, string> = {
  in_progress: 'In progress',
  submitted: 'Submitted',
  reopened: 'Reopened',
};

export const REGISTER_STATUS_TONES: Record<
  RegisterStatus,
  'success' | 'warning' | 'info' | 'draft' | 'danger'
> = {
  in_progress: 'warning',
  submitted: 'success',
  reopened: 'info',
};

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}