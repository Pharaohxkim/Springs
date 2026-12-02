import type { ComponentType } from 'react';
import type { Permission } from '@/foundation/permissions/catalog';

export type HomePrimaryScope =
  'admin' | 'class_teacher' | 'subject_teacher' | 'guardian' | 'student' | 'self';

export interface HomePrimarySection {
  id: string;
  scope: HomePrimaryScope;
  order: number;
  permissions?: Permission[];
  permissionsAnyOf?: readonly Permission[];
  component: ComponentType;
}

const REGISTRY = new Map<HomePrimaryScope, HomePrimarySection[]>();

export function registerHomePrimarySection(section: HomePrimarySection): void {
  const arr = REGISTRY.get(section.scope) ?? [];
  const idx = arr.findIndex((s) => s.id === section.id);
  if (idx >= 0) {
    arr[idx] = section;
  } else {
    arr.push(section);
  }
  arr.sort((a, b) => a.order - b.order);
  REGISTRY.set(section.scope, arr);
}

export function getHomePrimarySections(scope: HomePrimaryScope): HomePrimarySection[] {
  return REGISTRY.get(scope) ?? [];
}

export function __resetHomePrimarySectionsForTests(): void {
  REGISTRY.clear();
}
