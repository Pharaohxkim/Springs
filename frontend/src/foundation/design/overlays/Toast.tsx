import * as RadixToast from '@radix-ui/react-toast';
import { CheckCircle, WarningCircle, Info, X } from '@phosphor-icons/react';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { cn } from '../cn';

type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, 'id'>) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastTone, ReactNode> = {
  info: <Info size={20} weight="regular" className="text-ink-muted shrink-0" />,
  success: <CheckCircle size={20} weight="regular" className="text-state-ok shrink-0" />,
  error: <WarningCircle size={20} weight="regular" className="text-state-danger shrink-0" />,
};

const BORDERS: Record<ToastTone, string> = {
  info: 'border-line',
  success: 'border-state-ok/40',
  error: 'border-state-danger/40',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = crypto.randomUUID();
    setItems((prev) => [...prev, { ...t, id }]);
  }, []);

  const success = useCallback((title: string, description?: string) => notify({ title, description, tone: 'success' }), [notify]);
  const error = useCallback((title: string, description?: string) => notify({ title, description, tone: 'error' }), [notify]);
  const info = useCallback((title: string, description?: string) => notify({ title, description, tone: 'info' }), [notify]);

  const remove = (id: string) => setItems((prev) => prev.filter((i) => i.id !== id));

  return (
    <ToastContext.Provider value={{ notify, success, error, info }}>
      <RadixToast.Provider swipeDirection="right">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            defaultOpen
            duration={5000}
            onOpenChange={(open) => {
              if (!open) remove(item.id);
            }}
            className={cn(
              'bg-paper-raised border rounded-md shadow-elev2',
              'flex items-start gap-3 px-4 py-3',
              'data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:fade-in',
              'data-[state=closed]:animate-out data-[state=closed]:fade-out',
              'duration-base ease-enter',
              BORDERS[item.tone],
            )}
          >
            {ICONS[item.tone]}
            <div className="flex-1 min-w-0">
              <RadixToast.Title className="text-small text-ink font-medium">{item.title}</RadixToast.Title>
              {item.description && (
                <RadixToast.Description className="text-caption text-ink-muted mt-0.5">
                  {item.description}
                </RadixToast.Description>
              )}
            </div>
            <RadixToast.Close asChild>
              <button
                type="button"
                className="text-ink-muted hover:text-ink rounded-sm -m-1 p-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
                aria-label="Dismiss"
              >
                <X size={14} weight="bold" />
              </button>
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[360px] max-w-[calc(100vw-2rem)]" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}