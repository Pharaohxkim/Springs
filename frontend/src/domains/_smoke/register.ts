import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { smokeSyncAdapter } from './sync.adapter';

export function register(): void {
  registerSyncAdapter(smokeSyncAdapter);

  registerReadiness({
    domain: '_smoke',
    label: 'Smoke (dev)',
    order: 99,
    actions: [
      {
        id: 'smoke.notes_list',
        label: 'Notes list reachable',
        permission: null,
        check: async () => ({ state: 'ready' as const }),
      },
    ],
  });
}
