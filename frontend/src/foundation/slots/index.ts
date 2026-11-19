export type {
  SlotContext,
  DetailSectionContribution,
  DetailTabContribution,
  DetailActionContribution,
  DetailActionVariant,
} from './types';

export {
  registerDetailSection,
  registerDetailTab,
  registerDetailAction,
  getDetailSections,
  getDetailTabs,
  getDetailActions,
  __resetDetailSlotsForTests,
} from './registry';

export { DetailSlots } from './components/DetailSlots';
export type { DetailSlotsProps } from './components/DetailSlots';