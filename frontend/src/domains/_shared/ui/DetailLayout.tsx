import type { ReactNode } from 'react';

export interface DetailLayoutProps {
  main: ReactNode;
  sidebar: ReactNode;
}

/** Two-column detail layout. Main content left; metadata sidebar right. */
export function DetailLayout({ main, sidebar }: DetailLayoutProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 lg:gap-10">
      <div className="flex flex-col gap-6 min-w-0">{main}</div>
      <aside className="flex flex-col gap-6">{sidebar}</aside>
    </div>
  );
}