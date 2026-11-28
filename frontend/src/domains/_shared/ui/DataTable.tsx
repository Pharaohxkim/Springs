import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Skeleton,
  EmptyState,
  ErrorState,
  cn,
  listRowFeedback,
} from '@/foundation/design';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  width?: string;
  /** Hide this column in the mobile card layout. */
  hideOnMobile?: boolean;
  headerClassName?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  loadingRowCount?: number;
  empty: { title: string; description?: string; action?: ReactNode };
  error?: Error | null;
  onRetry?: () => void;
  rowLink?: (row: T) => string;
  rowActions?: (row: T) => ReactNode;
  footer?: ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  loadingRowCount = 5,
  empty,
  error,
  onRetry,
  rowLink,
  rowActions,
  footer,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div role="status" aria-label="Loading records" className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <div className="bg-paper-sunk h-10" />
        {Array.from({ length: loadingRowCount }).map((_, i) => (
          <div
            key={i}
            className="px-4 py-3 border-t border-line flex items-center gap-4"
          >
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-4 w-1/4 ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  if (error && rows.length === 0) {
    return (
      <ErrorState
        title="Couldn't load records"
        message={error.message || 'Check your connection and try again.'}
        {...(onRetry ? { onRetry } : {})}
      />
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={empty.title}
        {...(empty.description ? { description: empty.description } : {})}
        action={empty.action}
      />
    );
  }

  const visibleOnMobile = columns.filter((c) => !c.hideOnMobile);
  const [primaryCol, ...secondaryCols] = visibleOnMobile;

  return (
    <>
      {error ? (
        <div
          role="status"
          className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-state-warn/30 bg-paper-raised px-4 py-3"
        >
          <p className="text-small text-ink-muted">Showing saved results; the latest refresh failed.</p>
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}
      {/* Desktop / tablet: table */}
      <div className="hidden md:block bg-paper-raised border border-line rounded-md overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.width ? { width: col.width } : undefined}
                  className={cn(
                    'px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium',
                    col.align === 'right' && 'text-right',
                    col.headerClassName,
                  )}
                >
                  {col.header}
                </th>
              ))}
              {rowActions ? (
                <th scope="col" className="w-12">
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={cn('list-row border-t border-line', listRowFeedback())}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3 text-small text-ink',
                      col.align === 'right' && 'text-right tabular-nums',
                    )}
                  >
                    {rowLink && col.key === columns[0]?.key ? (
                      <Link
                        to={rowLink(row)}
                        className="press rounded-sm text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        {col.cell(row)}
                      </Link>
                    ) : col.cell(row)}
                  </td>
                ))}
                {rowActions ? (
                  <td className="px-4 py-3 text-right">
                    <div className="row-action-reveal flex min-h-11 min-w-11 items-center justify-end">
                      {rowActions(row)}
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: card list */}
      <ul className="md:hidden flex flex-col gap-2">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className={cn(
              'list-row rounded-md border border-line bg-paper-raised p-4',
              listRowFeedback(),
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                {rowLink ? (
                  <Link
                    to={rowLink(row)}
                    className="press block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    {renderMobileDetails(primaryCol, secondaryCols, row)}
                  </Link>
                ) : (
                  renderMobileDetails(primaryCol, secondaryCols, row)
                )}
              </div>
              {rowActions ? (
                <div className="row-action-reveal ml-2 shrink-0 self-start">
                  {rowActions(row)}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      {footer ? (
        <div className="mt-4 text-caption text-ink-muted">{footer}</div>
      ) : null}
    </>
  );
}

function renderMobileDetails<T>(
  primaryCol: Column<T> | undefined,
  secondaryCols: Column<T>[],
  row: T,
) {
  return (
    <>
      {primaryCol ? (
        <div className="text-body font-medium text-ink truncate">{primaryCol.cell(row)}</div>
      ) : null}
      {secondaryCols.length > 0 ? (
        <dl className="mt-2 flex flex-col gap-1">
          {secondaryCols.map((col) => (
            <div key={col.key} className="flex items-baseline justify-between gap-2">
              <dt className="text-caption text-ink-muted">{col.header}</dt>
              <dd className="text-small text-ink text-right">{col.cell(row)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}