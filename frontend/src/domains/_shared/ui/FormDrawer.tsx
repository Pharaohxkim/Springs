import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';

export interface FormDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClass: Record<NonNullable<FormDrawerProps['size']>, string> = {
  sm: 'md:max-w-sm',
  md: 'md:max-w-md',
  lg: 'md:max-w-xl',
};

/**
 * Right-side drawer on desktop; bottom sheet on mobile.
 * Uses native <dialog> for focus trapping and Escape.
 */
export function FormDrawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: FormDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        'p-0 m-0 bg-transparent backdrop:bg-ink/40',
        'w-full md:w-auto',
        'fixed inset-0 md:inset-auto',
        'md:ml-auto md:mr-0 md:top-0 md:bottom-0 md:h-full',
        open ? 'flex flex-col md:justify-start justify-end' : 'hidden',
      )}
    >
      <div
        className={cn(
          'flex flex-col bg-paper-raised shadow-elev3',
          'w-full md:w-[480px] lg:w-[560px]',
          'md:h-full md:max-h-full',
          'max-h-[90vh] rounded-t-lg md:rounded-none md:rounded-l-lg',
          sizeClass[size],
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-h4 font-display text-ink">{title}</h2>
            {description ? (
              <p className="mt-1 text-caption text-ink-muted">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink-muted hover:bg-paper-sunk hover:text-ink transition-colors duration-fast press shrink-0"
          >
            <X size={18} weight="bold" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
            {footer}
          </footer>
        ) : null}
      </div>
    </dialog>
  );
}