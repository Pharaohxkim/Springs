import * as Dialog from '@radix-ui/react-dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';
import { XIcon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  /** Bottom sheet on mobile, side (right) panel on desktop. */
  side?: 'bottom' | 'right';
  width?: 'sm' | 'md' | 'lg';
}

const SIDE_WIDTHS = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
};

export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  side = 'bottom',
  width = 'md',
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/25 data-[state=open]:animate-in data-[state=open]:fade-in data-[state=closed]:animate-out data-[state=closed]:fade-out duration-base" />
        <Dialog.Content
          className={cn(
            'fixed z-50 bg-paper-raised border-line shadow-elev2 flex flex-col',
            'data-[state=open]:animate-in data-[state=closed]:animate-out duration-base',
            side === 'bottom' && [
              'inset-x-0 bottom-0 max-h-[88vh] rounded-t-lg border-t px-6 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]',
              'data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
            ],
            side === 'right' && [
              'right-0 top-0 h-full w-[calc(100vw-3rem)] border-l px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]',
              'sm:w-full',
              SIDE_WIDTHS[width],
              'data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right',
            ],
          )}
        >
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title className="font-display text-h3 text-ink">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center text-ink-muted hover:text-ink rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                aria-label="Close"
              >
                <XIcon size={16} weight="bold" />
              </button>
            </Dialog.Close>
          </div>
          <VisuallyHidden asChild>
            <Dialog.Description>{title}</Dialog.Description>
          </VisuallyHidden>
          <div className="overflow-y-auto flex-1 -mx-1 px-1">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
