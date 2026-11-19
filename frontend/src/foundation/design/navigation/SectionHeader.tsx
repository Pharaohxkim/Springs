import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function SectionHeader({ title, description, actions, className }: SectionHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-4 mb-4 ${className ?? ''}`}>
      <div>
        <h2 className="font-display text-h3 text-ink">{title}</h2>
        {description && <p className="text-small text-ink-muted mt-1">{description}</p>}
      </div>
      {actions}
    </div>
  );
}