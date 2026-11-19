import type * as React from 'react';
import type { Permission } from '@/foundation/permissions';

/**
 * The context passed to every slot contribution component.
 *
 * `entityData` is the parent entity object the owning domain has
 * already fetched. It is READ-ONLY — contributions must not mutate it.
 * If a contribution needs to change the row, it must call the owning
 * domain's RPC (see HANDOFF §13).
 */
export interface SlotContext {
  entity: string;
  entityId: string;
  entityData?: unknown;
}

/**
 * A section contribution renders inline inside a detail page.
 * Order is ascending. Convention: 100 primary, 200+ secondary.
 */
export interface DetailSectionContribution {
  /** The parent entity type, e.g. "student". */
  entity: string;
  /** The contributing domain, e.g. "finance". */
  domain: string;
  /**
   * Stable ID within the domain. Two sections on the same entity from
   * the same domain must differ here. Defaults to "default".
   */
  sectionId?: string;
  /** Ascending order. Lower renders first. */
  order: number;
  /** If set, the section renders only when the caller holds this permission. */
  permission?: Permission | null;
  component: React.ComponentType<SlotContext>;
}

/**
 * A tab contribution appears in a DetailSlots-owned tab strip.
 * Tabs are deduped by `tabId` per entity.
 */
export interface DetailTabContribution {
  entity: string;
  domain: string;
  tabId: string;
  label: string;
  order: number;
  permission?: Permission | null;
  component: React.ComponentType<SlotContext>;
}

export type DetailActionVariant = 'primary' | 'secondary' | 'ghost';

interface DetailActionBase {
  entity: string;
  domain: string;
  actionId: string;
  label: string;
  order: number;
  permission?: Permission | null;
  variant?: DetailActionVariant;
}

/**
 * An action either renders a custom component (for flows that need
 * their own state, e.g. modals) or a simple button that calls `onClick`.
 * Supplying both is rejected by the compiler.
 */
export type DetailActionContribution =
  | (DetailActionBase & {
      /** Render a custom component — receives SlotContext as props. */
      component: React.ComponentType<SlotContext>;
    })
  | (DetailActionBase & {
      /** Simple button — DetailSlots renders it. */
      onClick: (ctx: SlotContext) => void | Promise<void>;
    });