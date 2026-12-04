import { Link } from 'react-router-dom';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { registerHomeWidget } from './registry';

function QuickLinksWidget() {
  const healthAccess = useCan('foundation.health.read').allowed;
  const settingsAccess = useCan('settings.general.read').allowed;

  return (
    <div className="bg-paper-raised border border-line rounded-md px-5 py-4">
      <p className="text-caption uppercase tracking-[0.08em] text-ink-muted mb-3">Quick links</p>
      <ul className="flex flex-col gap-1.5 text-small">
        <li><Link to="/settings/profile" className="text-brass hover:underline">Your profile</Link></li>
        {settingsAccess && (
          <li><Link to="/settings/notifications" className="text-brass hover:underline">Notification preferences</Link></li>
        )}
        {healthAccess && (
          <li><Link to="/admin/health" className="text-brass hover:underline">System health</Link></li>
        )}
      </ul>
    </div>
  );
}

export function registerFoundationWidgets(): void {
  registerHomeWidget({
    id: 'foundation.quick_links',
    domain: 'foundation',
    order: 20,
    permissions: [],
    component: QuickLinksWidget,
  });
}