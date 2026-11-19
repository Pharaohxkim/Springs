import { useState } from 'react';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useDevicesWithPresence } from '@/foundation/session/useDevicesWithPresence';
import { getOrCreateDeviceId } from '@/foundation/session/device';
import { signOut } from '@/foundation/auth/signOut';
import { supabase } from '@/lib/supabase';
import { Button } from '@/foundation/design/primitives/Button';
import { useToast } from '@/foundation/design/overlays/Toast';

const PRESENCE_LABEL: Record<string, string> = {
  online: 'Online',
  idle: 'Idle',
  away: 'Away',
  offline: 'Offline',
};

const PRESENCE_DOT: Record<string, string> = {
  online: 'bg-state-ok',
  idle: 'bg-brass',
  away: 'bg-ink-faint',
  offline: 'bg-line-strong',
};

export function DevicesSection() {
  const { devices } = useDevicesWithPresence();
  const currentDeviceId = getOrCreateDeviceId();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const signOutAll = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc('sign_out_everywhere');
    setBusy(false);
    if (error) {
      toast.error('Could not sign out', error.message);
      return;
    }
    toast.success(`Signed out on ${data ?? 0} device${data === 1 ? '' : 's'}`);
    await signOut();
  };

  return (
    <div>
      <SectionHeader
        title="Devices"
        description="Devices signed into your account. Sign out any device you don't recognise."
      />

      <div className="flex flex-col divide-y divide-line border border-line rounded-md">
        {devices.length === 0 && (
          <p className="text-small text-ink-muted px-4 py-3">No devices registered yet.</p>
        )}
        {devices.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={`inline-block h-2 w-2 rounded-pill ${PRESENCE_DOT[d.presence] ?? 'bg-line-strong'}`}
                />
                <p className="text-body text-ink truncate">{d.label}</p>
                {d.device_id === currentDeviceId && (
                  <span className="text-micro uppercase tracking-[0.08em] text-brass">
                    This device
                  </span>
                )}
              </div>
              <p className="text-caption text-ink-muted mt-0.5">
                {d.kind} · {PRESENCE_LABEL[d.presence] ?? 'Unknown'}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <Button variant="secondary" onClick={() => void signOutAll()} loading={busy}>
          Sign out on all devices
        </Button>
      </div>
    </div>
  );
}