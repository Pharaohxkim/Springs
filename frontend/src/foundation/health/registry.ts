import type { ReadinessSlice } from './types';
import type { ExpectedDomain } from './types';

const slices = new Map<string, ReadinessSlice>();

export function registerReadiness(slice: ReadinessSlice): void {
  if (slices.has(slice.domain)) {
    // Idempotent per HMR — replace rather than throw
    slices.set(slice.domain, slice);
    return;
  }
  slices.set(slice.domain, slice);
}

export function getReadinessSlices(): ReadinessSlice[] {
  return Array.from(slices.values()).sort((a, b) => a.order - b.order);
}

export function getReadinessSlice(domain: string): ReadinessSlice | undefined {
  return slices.get(domain);
}

/**
 * Canonical list of the 12 domains from A4. The health page renders each
 * as either its registered slice or a "Not yet contributed" placeholder.
 */
export const EXPECTED_DOMAINS: ExpectedDomain[] = [
  { number: 0,  code: 'identity',      label: 'Identity & Access' },
  { number: 1,  code: 'academic',      label: 'Academic Structure & Calendar' },
  { number: 2,  code: 'people',        label: 'People' },
  { number: 3,  code: 'teaching',      label: 'Teaching' },
  { number: 4,  code: 'assessment',    label: 'Assessment & Exams' },
  { number: 5,  code: 'attendance',    label: 'Attendance & Registers' },
  { number: 6,  code: 'supplementary', label: 'Supplementary & Activities' },
  { number: 7,  code: 'finance',       label: 'Finance & Fee Management' },
  { number: 8,  code: 'communication', label: 'Communication' },
  { number: 9,  code: 'operations',    label: 'Operations' },
  { number: 10, code: 'analytics',     label: 'Analytics' },
  { number: 11, code: 'settings',      label: 'Settings' },
];