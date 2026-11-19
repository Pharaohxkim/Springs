import { registerSyncAdapter } from '@/foundation/offline/adapters';
import { registerReadiness } from '@/foundation/health';
import { registerSettingsSection } from '@/foundation/settings';
import { registerHomeWidget } from '@/foundation/home';
import { identitySyncAdapter } from './sync.adapter';
import { identityReadinessSlice } from './readiness';
import { UserHomeWidget } from './components/UserHomeWidget';
import { IdentitySettingsSection } from './components/IdentitySettingsSection';

export function register(): void {
  registerSyncAdapter(identitySyncAdapter);
  registerReadiness(identityReadinessSlice);
  registerSettingsSection({
    id: 'identity',
    label: 'Identity & Access',
    order: 100,
    permission: 'identity.user.read',
    component: IdentitySettingsSection,
  });
  registerHomeWidget({
    id: 'identity.pending-invites',
    domain: 'identity',
    order: 100,
    permissions: ['identity.user.read'],
    component: UserHomeWidget,
  });
  // Domain 0 owns entity="user" and renders <DetailSlots> on UserDetailPage.
  // It registers no slot contributions itself; downstream domains will.
}