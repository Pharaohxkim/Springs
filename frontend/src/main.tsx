import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BootProvider } from '@/foundation/boot';
import { SessionChannelProvider } from '@/foundation/realtime';
import { SyncProvider } from '@/foundation/sync';
import { ToastProvider } from '@/foundation/design/overlays/Toast';
import { getSyncAdapters } from '@/foundation/offline/adapters';
import { initObservability, AppErrorBoundary } from '@/foundation/observability';
import { registerAllDomains } from './app/registration/domains';
import { App } from './app/App';
import './index.css';

registerAllDomains();
initObservability();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <BootProvider>
          <SessionChannelProvider>
            <SyncProvider adapters={getSyncAdapters()}>
              <ToastProvider>
                <AppErrorBoundary>
                  <App />
                </AppErrorBoundary>
              </ToastProvider>
            </SyncProvider>
          </SessionChannelProvider>
        </BootProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
