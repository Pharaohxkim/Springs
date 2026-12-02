import { useState } from 'react';
import {
  ArrowClockwiseIcon,
  DesktopTowerIcon,
  DeviceMobileIcon,
  DevicesIcon,
} from '@phosphor-icons/react';
import { Button, ErrorState, Skeleton } from '@/foundation/design';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useDevicesWithPresence } from '@/foundation/session/useDevicesWithPresence';
import { getOrCreateDeviceId } from '@/foundation/session/device';
import { signOut } from '@/foundation/auth/signOut';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/foundation/design/overlays/Toast';

const PRESENCE_LABEL: Record<string, string> = {
  online: 'Online now',
  idle: 'Idle',
  away: 'Away',
  offline: 'Offline',
};

const PRESENCE_STYLES: Record<string, string> = {
  online: 'bg-state-ok/10 text-state-ok border-state-ok/20',
  idle: 'bg-brass-soft text-ink border-brass/30',
  away: 'bg-paper-sunk text-ink-muted border-line',
  offline: 'bg-paper-sunk text-ink-muted border-line',
};

function formatLastSeen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Last seen time unavailable';
  return `Last seen ${date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })}`;
}

function deviceIcon(kind: string) {
  if (kind === 'phone' || kind === 'tablet') return DeviceMobileIcon;
  if (kind === 'desktop') return DesktopTowerIcon;
  return DevicesIcon;
}

export function DevicesSection() {
  const { devices, isLoading, error, refetch } = useDevicesWithPresence();
  const currentDeviceId = getOrCreateDeviceId();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const signOutAll = async () => {
    setBusy(true);
    try {
      const { error: signOutError } = await supabase.rpc('sign_out_everywhere');
      if (signOutError) throw signOutError;
      toast.success('Signed out everywhere', 'You will need to sign in again to continue.');
      await signOut();
    } catch (error: unknown) {
      toast.error(
        'Could not sign out on other devices',
        error instanceof Error ? error.message : 'Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Devices"
        description="Review devices signed into your account and remove any you do not recognize."
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28 w-full rounded-md" />
          <Skeleton className="h-28 w-full rounded-md" />
        </div>
      ) : error ? (
        <ErrorState
          title="Devices could not be loaded"
          message={error.message || 'Check your connection and try again.'}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : devices.length === 0 ? (
        <div className="rounded-md border border-dashed border-line-strong bg-paper p-8 text-center">
          <DevicesIcon size={28} className="mx-auto text-ink-muted" />
          <h3 className="mt-3 text-small font-medium text-ink">No registered devices</h3>
          <p className="mt-1 text-caption text-ink-muted">
            Devices will appear here after you sign in on them.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {devices.map((device) => {
            const Icon = deviceIcon(device.kind);
            const isCurrent = device.device_id === currentDeviceId;

            return (
              <article
                key={device.id}
                className="rounded-md border border-line bg-paper p-4 transition-colors duration-fast hover:bg-paper-raised sm:p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-paper-sunk text-ink-muted">
                    <Icon size={20} weight="bold" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-small font-medium text-ink">{device.label}</h3>
                      {isCurrent ? (
                        <span className="rounded-pill bg-petrol/10 px-2.5 py-1 text-micro font-medium text-petrol">
                          This device
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-caption capitalize text-ink-muted">{device.kind}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-caption ${
                      PRESENCE_STYLES[device.presence] ?? 'bg-paper-sunk text-ink-muted border-line'
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`h-1.5 w-1.5 rounded-full ${
                        device.presence === 'online' ? 'bg-state-ok' : 'bg-ink-faint'
                      }`}
                    />
                    {PRESENCE_LABEL[device.presence] ?? 'Presence unknown'}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {formatLastSeen(device.last_seen_at)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 rounded-md border border-state-danger/20 bg-state-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h3 className="text-small font-medium text-ink">Sign out everywhere</h3>
          <p className="mt-1 text-caption text-ink-muted">
            End your active sessions across all devices, including this one.
          </p>
        </div>
        <Button
          variant="destructive-ghost"
          onClick={() => void signOutAll()}
          disabled={busy || isLoading || devices.length === 0}
          loading={busy}
        >
          <ArrowClockwiseIcon size={16} weight="bold" />
          Sign out everywhere
        </Button>
      </div>
    </div>
  );
}
