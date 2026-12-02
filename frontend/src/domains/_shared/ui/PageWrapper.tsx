import type { ReactNode } from 'react';
import { cn } from '@/foundation/design';

export interface PageWrapperProps {
  children: ReactNode;
  /** default = max-w-6xl; wide = max-w-7xl; narrow = max-w-3xl; full = max-w-none */
  size?: 'default' | 'wide' | 'narrow' | 'full';
  className?: string;
}

const sizeClass: Record<NonNullable<PageWrapperProps['size']>, string> = {
  default: 'max-w-6xl',
  wide: 'max-w-7xl',
  narrow: 'max-w-3xl',
  full: 'max-w-none',
};

export function PageWrapper({ children, size = 'default', className }: PageWrapperProps) {
  return (
    <div className={cn('px-4 sm:px-6 lg:px-10 py-6 sm:py-10', sizeClass[size], className)}>
      {children}
    </div>
  );
}