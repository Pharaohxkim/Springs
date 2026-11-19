import type { Permission } from '@/foundation/permissions';
import type {
  DetailSectionContribution,
  DetailTabContribution,
  DetailActionContribution,
} from './types';

const sections = new Map<string, DetailSectionContribution[]>();
const tabs = new Map<string, DetailTabContribution[]>();
const actions = new Map<string, DetailActionContribution[]>();

function sectionKey(s: DetailSectionContribution): string {
  return `${s.domain}::${s.sectionId ?? 'default'}`;
}

function byOrder(a: { order: number }, b: { order: number }): number {
  return a.order - b.order;
}

// --- registration ----------------------------------------------------------

/**
 * Register a section contribution. Idempotent on (domain, sectionId).
 * Safe to call from a domain's `register.ts` at boot.
 */
export function registerDetailSection(c: DetailSectionContribution): void {
  const list = sections.get(c.entity) ?? [];
  const key = sectionKey(c);
  const idx = list.findIndex((x) => sectionKey(x) === key);
  if (idx >= 0) {
    list[idx] = c;
  } else {
    list.push(c);
  }
  sections.set(c.entity, list);
}

/**
 * Register a tab contribution. Idempotent on tabId per entity.
 */
export function registerDetailTab(c: DetailTabContribution): void {
  const list = tabs.get(c.entity) ?? [];
  const idx = list.findIndex((x) => x.tabId === c.tabId);
  if (idx >= 0) {
    list[idx] = c;
  } else {
    list.push(c);
  }
  tabs.set(c.entity, list);
}

/**
 * Register an action contribution. Idempotent on actionId per entity.
 */
export function registerDetailAction(c: DetailActionContribution): void {
  const list = actions.get(c.entity) ?? [];
  const idx = list.findIndex((x) => x.actionId === c.actionId);
  if (idx >= 0) {
    list[idx] = c;
  } else {
    list.push(c);
  }
  actions.set(c.entity, list);
}

// --- getters ---------------------------------------------------------------

/**
 * Returns visible sections for an entity, ascending by `order`.
 * If `permissions` is provided, contributions whose `permission` is not
 * in the set are excluded. If omitted, all sections are returned (used by
 * tests and admin views; the runtime always passes a set).
 */
export function getDetailSections(
  entity: string,
  permissions?: Set<Permission>,
): readonly DetailSectionContribution[] {
  const list = (sections.get(entity) ?? []).slice().sort(byOrder);
  if (!permissions) return list;
  return list.filter((s) => !s.permission || permissions.has(s.permission));
}

export function getDetailTabs(
  entity: string,
  permissions?: Set<Permission>,
): readonly DetailTabContribution[] {
  const list = (tabs.get(entity) ?? []).slice().sort(byOrder);
  if (!permissions) return list;
  return list.filter((t) => !t.permission || permissions.has(t.permission));
}

export function getDetailActions(
  entity: string,
  permissions?: Set<Permission>,
): readonly DetailActionContribution[] {
  const list = (actions.get(entity) ?? []).slice().sort(byOrder);
  if (!permissions) return list;
  return list.filter((a) => !a.permission || permissions.has(a.permission));
}

// --- test support ----------------------------------------------------------

/**
 * Clears every registration. Exported for Vitest only; no production code
 * calls this. The boot sequence relies on idempotent registration rather
 * than teardown.
 */
export function __resetDetailSlotsForTests(): void {
  sections.clear();
  tabs.clear();
  actions.clear();
}