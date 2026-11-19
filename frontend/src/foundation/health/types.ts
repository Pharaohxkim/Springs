import type { ComponentType } from 'react';
import type { Permission } from '@/foundation/permissions/catalog';

export type ReadinessState = 'ready' | 'not-ready' | 'error' | 'not-applicable' | 'unknown';

export interface ReadinessActionResult {
  state: ReadinessState;
  message?: string;
  details?: Record<string, unknown>;
}

export interface ReadinessAction {
  id: string;
  label: string;
  permission: Permission | null;
  /** Runs the check. Only invoked for users who hold the permission. */
  check: () => Promise<ReadinessActionResult>;
}

export interface ReadinessSlice {
  domain: string;
  label: string;
  order: number;
  actions?: ReadinessAction[];
  component?: ComponentType;
}

export interface ExpectedDomain {
  number: number;
  code: string;
  label: string;
}