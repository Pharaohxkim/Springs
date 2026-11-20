import type { ReactNode } from 'react';

export interface MobileFABProps {
  onClick: () => void;
  icon: ReactNode;
  label: string;
}

export function MobileFAB({ onClick, icon, label }: MobileFABProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5rem)' }}
      className="lg:hidden fixed right-4 z-30 h-14 w-14 rounded-pill bg-petrol text-ink-inverse shadow-elev3 press flex items-center justify-center hover:bg-petrol-hover active:bg-petrol-press transition-colors duration-fast"
    >
      {icon}
    </button>
  );
}