import type { ComponentType } from 'react';
import type { Permission } from '@/foundation/permissions/catalog';
import type { HomePrimaryScope } from './primary';

export interface HomeWidget {
  id: string;
  domain: string;
  order: number;
  /** Caller must hold all of these permissions for the widget to render. */
  permissions: Permission[];
  /** Optional dashboard audience; omitted widgets remain visible in every scope. */
  scopes?: HomePrimaryScope[];
  component: ComponentType;
}