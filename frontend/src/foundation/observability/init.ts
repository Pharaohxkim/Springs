import { initErrorTracking } from './errors';
import { installGlobalHandlers } from './globalHandlers';

export function initObservability(): void {
  initErrorTracking();
  installGlobalHandlers();
}