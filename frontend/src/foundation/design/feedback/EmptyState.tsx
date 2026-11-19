import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="relative flex flex-col items-center text-center py-16 px-6 rounded-md border border-line bg-paper-raised overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-0 bg-ruled opacity-[0.06] pointer-events-none"
      />
      <div className="relative flex flex-col items-center max-w-sm">
        {icon ?? (
          <svg width="48" height="48" viewBox="0 0 48 48" className="text-line-strong" aria-hidden>
            <rect x="8" y="6" width="32" height="36" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <line x1="14" y1="16" x2="34" y2="16" stroke="currentColor" strokeWidth="1.5" />
            <line x1="14" y1="24" x2="34" y2="24" stroke="currentColor" strokeWidth="1.5" />
            <line x1="14" y1="32" x2="26" y2="32" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        )}
        <h3 className="font-display text-h3 text-ink mt-4">{title}</h3>
        {description && <p className="text-small text-ink-muted mt-2">{description}</p>}
        {action && <div className="mt-6">{action}</div>}
      </div>
    </div>
  );
}