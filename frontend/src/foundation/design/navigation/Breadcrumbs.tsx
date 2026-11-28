import { CaretRightIcon } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

function CrumbLink({ item }: { item: BreadcrumbItem }) {
  if (!item.to) {
    return (
      <span
        aria-current="page"
        className="block min-w-0 max-w-full truncate rounded-sm bg-paper-sunk/60 px-2 py-1 font-semibold text-ink"
      >
        {item.label}
      </span>
    );
  }

  return (
    <Link
      to={item.to}
      className="touch-target block max-w-24 truncate rounded-sm px-2 py-1 text-ink-muted underline-offset-2 transition-colors duration-fast hover:bg-paper-sunk/70 hover:text-petrol hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
    >
      {item.label}
    </Link>
  );
}

export function Breadcrumbs({ items, className = '' }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  const shouldCollapse = items.length > 3;
  const hiddenItems = shouldCollapse ? items.slice(1, -2) : [];
  const visibleItems = shouldCollapse ? [...items.slice(0, 1), ...items.slice(-2)] : items;

  return (
    <nav aria-label="Breadcrumb" className={`relative min-w-0 ${className}`}>
      <ol className="flex min-w-0 items-center gap-1">
        {visibleItems.map((item, index) => {
          return (
            <li
              key={`${item.label}-${item.to ?? 'current'}`}
              className={`flex min-w-0 items-center gap-1 ${
                index === visibleItems.length - 1 ? 'flex-1' : 'shrink-0'
              }`}
            >
              {index > 0 && (
                <CaretRightIcon
                  size={12}
                  weight="bold"
                  aria-hidden
                  className="shrink-0 text-ink-faint"
                />
              )}
              <CrumbLink item={item} />
              {shouldCollapse && index === 0 && hiddenItems.length > 0 && (
                <details className="relative shrink-0">
                  <summary
                    aria-label="Show earlier breadcrumb locations"
                    className="touch-target flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-paper-sunk hover:text-petrol focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
                  >
                    <span aria-hidden className="font-semibold">
                      ···
                    </span>
                  </summary>
                  <ol className="absolute left-0 top-full z-50 mt-1 flex min-w-[11rem] flex-col rounded-md border border-line bg-paper-raised p-2 shadow-elev2">
                    {hiddenItems.map((hiddenItem) => (
                      <li key={`${hiddenItem.label}-${hiddenItem.to ?? 'current'}`}>
                        <CrumbLink item={hiddenItem} />
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
