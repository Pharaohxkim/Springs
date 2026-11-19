import type { ComponentType } from 'react';
import type { Permission } from '@/foundation/permissions/catalog';

export interface SettingsSection {
  id: string;
  label: string;
  order: number;
  permission: Permission | null;
  component: ComponentType;
}