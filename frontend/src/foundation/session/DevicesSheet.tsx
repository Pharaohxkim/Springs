import { useState } from 'react';
import { Sheet } from '@/foundation/ui/Sheet';
import { useDevicesWithPresence, type Presence } from './useDevicesWithPresence';
import { getOrCreateDeviceId } from './device';
import { supabase } from '@/lib/supabase';
import { signOut } from '@/foundation/auth/signOut';

interface DevicesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PRESENCE_META: Record<Presence, { label: string; color: string }> = {
  online: { label: 'Online', color: 'bg-state-ok' },
  idle: { label: 'Idle', color: 'bg-brass' },
  away: { label: 'Away', color: 'bg-ink-muted' },
  offline: { label: 'Offline', color: 'bg-ink-strong' },
};

function formatLastSeen(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${String(mins)} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${String(hours)} hr ago`;
  const days = Math.floor(hours / 24);
  return `${String(days)}d ago`;
}

export function DevicesSheet({ open, onOpenChange }: DevicesSheetProps) {
  const { devices, error, isLoading } = useDevicesWithPresence();
  const currentDeviceId = getOrCreateDeviceId();
  const [busy, setBusy] = useState(false);

  const handleSignOutEverywhere = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('sign_out_everywhere');
    setBusy(false);
    if (!error) {
      await signOut();
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Your devices">
      <div className="flex flex-col gap-1">
        {error && (
          <p role="alert" className="text-small text-state-danger py-4">
            Could not load devices: {error.message}
          </p>
        )}
        {isLoading && (
          <p className="text-small text-ink-muted py-4">Loading devices...</p>
        )}
        {!error && !isLoading && devices.length === 0 && (
          <p className="text-small text-ink-muted py-4">No devices registered yet.</p>
        )}
        {devices.map((device) => {
          const isCurrent = device.device_id === currentDeviceId;
          const isRevoked = device.revoked_at !== null;
          const meta = PRESENCE_META[device.presence];
          return (
            <div
              key={device.id}
              className="flex items-center justify-between py-3 border-b border-line last:border-b-0"
            >
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={`inline-block h-2 w-2 rounded-pill ${isRevoked ? 'bg-line-strong' : meta.color}`}
                  />
                  <span className="text-body text-ink truncate">{device.label}</span>
                  {isCurrent && (
                    <span className="text-micro uppercase tracking-[0.08em] text-brass shrink-0">
                      This device
                    </span>
                  )}
                  {isRevoked && (
                    <span className="text-micro uppercase tracking-[0.08em] text-ink-faint shrink-0">
                      Signed out
                    </span>
                  )}
                </div>
                <span className="text-caption text-ink-muted">
                  {isRevoked
                    ? `${device.kind} · signed out ${formatLastSeen(device.last_seen_at)}`
                    : `${device.kind} · ${meta.label.toLowerCase()} · seen ${formatLastSeen(device.last_seen_at)}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 pt-6 border-t border-line">
        <button
          type="button"
          onClick={() => {
            void handleSignOutEverywhere();
          }}
          disabled={busy}
          className="w-full press text-small text-state-danger border border-state-danger rounded-md py-2.5 hover:bg-state-danger/5 disabled:opacity-50 transition-colors duration-fast"
        >
          {busy ? 'Signing out…' : 'Sign out on all devices'}
        </button>
      </div>
    </Sheet>
  );
}