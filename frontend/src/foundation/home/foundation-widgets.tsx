import { Link } from 'react-router-dom';
import { useBoot } from '@/foundation/boot';
import { useCan } from '@/foundation/permissions/useMyPermissions';
import { registerHomeWidget } from './registry';

function WelcomeWidget() {
  const { state } = useBoot();
  const email = state.kind === 'home' || state.kind === 'locked' ? state.session.email : '';
  return (
    <div>
      <p className="text-caption uppercase tracking-[0.08em] text-ink-muted">Home</p>
      <h1 className="font-display text-h1 mt-2">Welcome back.</h1>
      <div className="h-px w-12 bg-brass mt-3" />
      <p className="text-small text-ink-muted mt-3">Signed in as {email}.</p>
    </div>
  );
}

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

function GettingStartedWidget() {
  const healthAccess = useCan('foundation.health.read').allowed;
  if (!healthAccess) return null;
  return (
    <div className="bg-brass-soft border border-brass rounded-md px-5 py-4">
      <p className="text-caption uppercase tracking-[0.08em] text-[#7A5525] mb-2">Getting started</p>
      <p className="text-small text-[#7A5525]">
        Welcome to Springs Connect. Domains arrive one at a time. Check{' '}
        <Link to="/admin/health" className="underline">system health</Link> to
        see what is ready.
      </p>
    </div>
  );
}

export function registerFoundationWidgets(): void {
  registerHomeWidget({ id: 'foundation.welcome',       domain: 'foundation', order: 0,  permissions: [], component: WelcomeWidget });
  registerHomeWidget({ id: 'foundation.getting_started', domain: 'foundation', order: 10, permissions: [], component: GettingStartedWidget });
  registerHomeWidget({ id: 'foundation.quick_links',   domain: 'foundation', order: 20, permissions: [], component: QuickLinksWidget });
}