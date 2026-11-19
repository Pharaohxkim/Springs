import * as Dialog from '@radix-ui/react-dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import type { ReactNode } from 'react';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}

export function Sheet({ open, onOpenChange, title, children }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/20 data-[state=open]:animate-in data-[state=open]:fade-in data-[state=closed]:animate-out data-[state=closed]:fade-out duration-base" />
        <Dialog.Content
          className={[
            'fixed z-50 bg-paper-raised border-line shadow-elev2 flex flex-col',
            'inset-x-0 bottom-0 max-h-[85vh] rounded-t-lg border-t px-6 py-6',
            'data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom',
            'data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom',
            'sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2',
            'sm:max-w-[420px] sm:w-full sm:rounded-lg sm:border',
          ].join(' ')}
        >
          <Dialog.Title className="font-display text-h3 text-ink mb-4">{title}</Dialog.Title>
          <VisuallyHidden asChild>
            <Dialog.Description>Manage your connected devices</Dialog.Description>
          </VisuallyHidden>
          <div className="overflow-y-auto">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}