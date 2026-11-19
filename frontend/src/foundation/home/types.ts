import type { ComponentType } from 'react';
import type { Permission } from '@/foundation/permissions/catalog';

export interface HomeWidget {
  id: string;
  domain: string;
  order: number;
  /** Caller must hold all of these permissions for the widget to render. */
  permissions: Permission[];
  component: ComponentType;
}