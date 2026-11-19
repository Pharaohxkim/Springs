import { useSyncStatus } from '@/foundation/offline/hooks/useSyncStatus';
import { useSessionChannel } from '@/foundation/realtime';
import { useMyDevices } from '@/foundation/session/useMyDevices';
import { supabase } from '@/lib/supabase';
import { registerReadiness } from './registry';

function FoundationLiveState() {
  const sync = useSyncStatus();
  const realtime = useSessionChannel();
  const { data: devices = [] } = useMyDevices();
  const activeDevices = devices.filter((d) => !d.revoked_at).length;

  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-small">
      <dt className="text-ink-muted">Network</dt>
      <dd className="text-ink">{sync.online ? 'Online' : 'Offline'}</dd>
      <dt className="text-ink-muted">Sync queue</dt>
      <dd className="text-ink tabular">
        {sync.pending} pending · {sync.blocked} blocked · {sync.dead} failed
      </dd>
      <dt className="text-ink-muted">Realtime channel</dt>
      <dd className="text-ink">{realtime.state}</dd>
      <dt className="text-ink-muted">Active devices</dt>
      <dd className="text-ink tabular">{activeDevices}</dd>
    </dl>
  );
}

async function checkBackend() {
  const url = import.meta.env.VITE_BACKEND_URL as string | undefined;
  if (!url) return { state: 'not-applicable' as const, message: 'VITE_BACKEND_URL not set' };
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { state: 'error' as const, message: `HTTP ${res.status}` };
    const body = (await res.json()) as { status?: string };
    if (body.status === 'ok') return { state: 'ready' as const };
    return { state: 'not-ready' as const, message: 'Unexpected response' };
  } catch (err) {
    return {
      state: 'error' as const,
      message: err instanceof Error ? err.message : 'Fetch failed',
    };
  }
}

async function checkStorage() {
  try {
    const { error } = await supabase.storage.from('suzzie-springs-documents').list('', { limit: 1 });
    if (error) return { state: 'error' as const, message: error.message };
    return { state: 'ready' as const };
  } catch (err) {
    return {
      state: 'error' as const,
      message: err instanceof Error ? err.message : 'Storage check failed',
    };
  }
}

export function registerFoundationReadiness(): void {
  registerReadiness({
    domain: 'foundation',
    label: 'Foundation',
    order: 0,
    component: FoundationLiveState,
    actions: [
      {
        id: 'foundation.backend',
        label: 'Python backend reachable',
        permission: 'foundation.health.read',
        check: checkBackend,
      },
      {
        id: 'foundation.storage',
        label: 'Storage bucket reachable',
        permission: 'foundation.health.read',
        check: checkStorage,
      },
    ],
  });
}