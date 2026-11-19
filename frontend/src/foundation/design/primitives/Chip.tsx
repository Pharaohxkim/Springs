import { X } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export interface ChipProps {
  children: ReactNode;
  onRemove?: () => void;
  className?: string;
}

export function Chip({ children, onRemove, className }: ChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill',
        'bg-paper-sunk border border-line px-3 py-1 text-small text-ink',
        className,
      )}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="text-ink-muted hover:text-ink rounded-pill focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
          aria-label="Remove"
        >
          <X size={12} weight="bold" />
        </button>
      )}
    </span>
  );
}