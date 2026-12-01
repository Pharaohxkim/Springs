import type { ReactNode } from 'react';
import { cn } from '@/foundation/design';

export interface PageWrapperProps {
  children: ReactNode;
  /** default = max-w-7xl; wide = max-w-screen-2xl; narrow = max-w-3xl */
  size?: 'default' | 'wide' | 'narrow';
  className?: string;
}

const sizeClass: Record<NonNullable<PageWrapperProps['size']>, string> = {
  default: 'max-w-7xl',
  wide: 'max-w-screen-2xl',
  narrow: 'max-w-3xl',
};

/**
 * Outer container every page uses so horizontal rhythm is consistent.
 * Mirrors the reference page: px-6 lg:px-10 py-10.
 */
export function PageWrapper({ children, size = 'default', className }: PageWrapperProps) {
  return (
    <div className={cn('mx-auto w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-10', sizeClass[size], className)}>
      {children}
    </div>
  );
}