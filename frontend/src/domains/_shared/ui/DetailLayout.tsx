import type { ReactNode } from 'react';

export interface DetailLayoutProps {
  main: ReactNode;
  sidebar: ReactNode;
  hideSidebarOnMobile?: boolean;
}

/** Two-column detail layout. Main content left; metadata sidebar right. */
export function DetailLayout({ main, sidebar, hideSidebarOnMobile = false }: DetailLayoutProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 lg:gap-10">
      <div className="flex flex-col gap-6 min-w-0">{main}</div>
      <aside className={`${hideSidebarOnMobile ? 'hidden lg:flex' : 'flex'} flex-col gap-6`}>
        {sidebar}
      </aside>
    </div>
  );
}