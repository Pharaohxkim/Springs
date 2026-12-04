import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useBoot } from '@/foundation/boot';
import { TooltipProvider } from '@/foundation/design';
import { useToast } from '@/foundation/design/overlays/Toast';
import { useSessionGuard } from '@/foundation/session/useSessionGuard';
import { useSessionHeartbeat } from '@/foundation/session/useSessionHeartbeat';
import { useRegisterDevice } from '@/foundation/session/useRegisterDevice';
import { useRegisterPushToken } from '@/foundation/session/useRegisterPushToken';
import { usePermissionRealtimeSync } from '@/foundation/permissions/usePermissionRealtimeSync';
import { useNotificationsRealtime } from '@/foundation/notifications';
import { detectDeviceKind, getOrCreateDeviceId } from '@/foundation/session/device';
import { TopBar } from './TopBar';
import { NavRail } from './NavRail';
import { MobileTabBar } from './MobileTabBar';
import { useFeatureFlagsRealtimeSync } from '@/foundation/feature-flags';

export function AppShell() {
  const { signOut } = useBoot();
  const registerDevice = useRegisterDevice();
  const toast = useToast();
  const [deviceRegistered, setDeviceRegistered] = useState(false);

  const handleRevoked = useCallback(() => {
    void signOut();
  }, [signOut]);

  useSessionGuard(handleRevoked);
  useSessionHeartbeat(handleRevoked, deviceRegistered);
  usePermissionRealtimeSync();
  useFeatureFlagsRealtimeSync();
  useRegisterPushToken();

  useNotificationsRealtime({
    onNew: (n) => {
      toast.notify({
        title: n.title,
        ...(n.body ? { description: n.body } : {}),
        tone: n.kind === 'success' ? 'success' : n.kind === 'danger' ? 'error' : 'info',
      });
    },
  });

  useEffect(() => {
    registerDevice.mutate({
      label: `${detectDeviceKind()} · ${getOrCreateDeviceId().slice(0, 6)}`,
      capabilities: {},
    }, {
      onSuccess: () => {
        setDeviceRegistered(true);
      },
      onError: (error: Error) => {
        toast.error('Device registration failed', error.message);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <TooltipProvider>
      <div className="app-viewport safe-top flex flex-col bg-paper">
        <TopBar />
        <div className="flex-1 flex min-h-0">
          <NavRail />
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
            <Outlet />
          </main>
        </div>
        <MobileTabBar />
      </div>
    </TooltipProvider>
  );
}
