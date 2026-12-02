export {
    registerHomePrimarySection,
    getHomePrimarySections,
    __resetHomePrimarySectionsForTests,
} from './primary';
export type {
    HomePrimarySection,
    HomePrimaryScope,
} from './primary';

// widgets
export { registerHomeWidget, getHomeWidgets } from './registry';
export { registerFoundationWidgets } from './foundation-widgets';
export type { HomeWidget } from './types';