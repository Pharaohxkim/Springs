import { Fragment, useMemo, useState } from 'react';
import {
  isPermission,
  useMyPermissions,
  type Permission,
} from '@/foundation/permissions';
import {
  getDetailActions,
  getDetailSections,
  getDetailTabs,
} from '../registry';
import type {
  DetailActionContribution,
  DetailSectionContribution,
  DetailTabContribution,
  SlotContext,
} from '../types';

export interface DetailSlotsProps {
  entity: string;
  entityId: string;
  entityData?: unknown;
}

function usePermissionSet(): Set<Permission> {
  const { data = [] } = useMyPermissions();
  return useMemo(
    () => new Set(data.map(({ permission_code }) => permission_code).filter(isPermission)),
    [data],
  );
}

/**
 * Renders every slot contribution registered for `entity`:
 *  - actions as a compact action bar (top)
 *  - sections inline (middle)
 *  - tabs in a self-contained tab strip (bottom)
 *
 * Returns `null` when nothing is visible. Never mutates `entityData`.
 */
export function DetailSlots({ entity, entityId, entityData }: DetailSlotsProps) {
  const permissions = usePermissionSet();

  const sections = useMemo(
    () => getDetailSections(entity, permissions),
    [entity, permissions],
  );
  const tabs = useMemo(
    () => getDetailTabs(entity, permissions),
    [entity, permissions],
  );
  const actions = useMemo(
    () => getDetailActions(entity, permissions),
    [entity, permissions],
  );

  if (sections.length === 0 && tabs.length === 0 && actions.length === 0) {
    return null;
  }

  const ctx: SlotContext = { entity, entityId, entityData };

  return (
    <>
      {actions.length > 0 && <DetailSlotsActions actions={actions} ctx={ctx} />}
      {sections.length > 0 && <DetailSlotsSections sections={sections} ctx={ctx} />}
      {tabs.length > 0 && <DetailSlotsTabs tabs={tabs} ctx={ctx} />}
    </>
  );
}

// --- actions ---------------------------------------------------------------

function DetailSlotsActions({
  actions,
  ctx,
}: {
  actions: readonly DetailActionContribution[];
  ctx: SlotContext;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {actions.map((action) => (
        <DetailActionSlot key={action.actionId} action={action} ctx={ctx} />
      ))}
    </div>
  );
}

function DetailActionSlot({
  action,
  ctx,
}: {
  action: DetailActionContribution;
  ctx: SlotContext;
}) {
  if ('component' in action) {
    const Component = action.component;
    return <Component {...ctx} />;
  }
  const variant = action.variant ?? 'secondary';
  const variantClass =
    variant === 'primary'
      ? 'border-transparent font-semibold'
      : variant === 'ghost'
        ? 'border-transparent'
        : '';
  return (
    <button
      type="button"
      onClick={() => {
        void action.onClick(ctx);
      }}
      className={`rounded-md border px-3 py-1.5 text-sm font-medium ${variantClass}`}
    >
      {action.label}
    </button>
  );
}

// --- sections --------------------------------------------------------------

function DetailSlotsSections({
  sections,
  ctx,
}: {
  sections: readonly DetailSectionContribution[];
  ctx: SlotContext;
}) {
  return (
    <>
      {sections.map((section) => {
        const Component = section.component;
        return (
          <Fragment key={`${section.domain}::${section.sectionId ?? 'default'}`}>
            <Component {...ctx} />
          </Fragment>
        );
      })}
    </>
  );
}

// --- tabs ------------------------------------------------------------------

function DetailSlotsTabs({
  tabs,
  ctx,
}: {
  tabs: readonly DetailTabContribution[];
  ctx: SlotContext;
}) {
  const [activeId, setActiveId] = useState<string>(tabs[0]?.tabId ?? '');
  const active = tabs.find((t) => t.tabId === activeId) ?? tabs[0];

  if (!active) return null;
  const ActiveComponent = active.component;

  return (
    <section className="mt-6">
      <div role="tablist" className="mb-3 flex items-center gap-1 border-b">
        {tabs.map((tab) => {
          const selected = tab.tabId === active.tabId;
          return (
            <button
              key={tab.tabId}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(tab.tabId)}
              className={`px-3 py-2 text-sm font-medium ${
                selected
                  ? 'border-b-2 border-current font-semibold'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">
        <ActiveComponent {...ctx} />
      </div>
    </section>
  );
}