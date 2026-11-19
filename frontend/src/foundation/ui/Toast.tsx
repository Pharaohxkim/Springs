import * as RadixToast from '@radix-ui/react-toast';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'error';
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = crypto.randomUUID();
    setItems((prev) => [...prev, { ...t, id }]);
  }, []);

  const remove = (id: string) =>
    setItems((prev) => prev.filter((i) => i.id !== id));

  return (
    <ToastContext.Provider value={{ notify }}>
      <RadixToast.Provider swipeDirection="right">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            open
            onOpenChange={(open) => {
              if (!open) remove(item.id);
            }}
            duration={5000}
            className={[
              'bg-paper-raised border rounded-md shadow-elev2 px-4 py-3',
              'data-[state=open]:animate-in data-[state=open]:slide-in-from-right',
              item.tone === 'error' ? 'border-state-danger' : '',
              item.tone === 'success' ? 'border-state-ok' : '',
              item.tone === 'info' ? 'border-line' : '',
            ].join(' ')}
          >
            <RadixToast.Title className="text-body text-ink font-medium">
              {item.title}
            </RadixToast.Title>
            {item.description && (
              <RadixToast.Description className="text-small text-ink-muted mt-1">
                {item.description}
              </RadixToast.Description>
            )}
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