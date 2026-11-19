import type { ReactNode } from 'react';
import { cn } from '../cn';

export interface Tab {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface TabBarProps {
  tabs: Tab[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
}

export function TabBar({ tabs, active, onChange, className }: TabBarProps) {
  return (
    <div
      role="tablist"
      className={cn('flex gap-6 border-b border-line', className)}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'inline-flex items-center gap-2 pb-3 text-small font-medium transition-colors duration-fast',
            'border-b-2 -mb-px',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
            active === tab.id
              ? 'text-ink border-petrol'
              : 'text-ink-muted border-transparent hover:text-ink',
          )}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}