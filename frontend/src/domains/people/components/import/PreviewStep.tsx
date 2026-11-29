import { useMemo, useState } from 'react';
import { CheckCircle, Warning, XCircle, DownloadSimple } from '@phosphor-icons/react';
import { Button, Skeleton } from '@/foundation/design';
import type { ImportPreviewResult } from '../../hooks/import';

export interface PreviewStepProps {
  result: ImportPreviewResult | null;
  isPending: boolean;
  error: Error | null;
  onBack: () => void;
  onCommit: () => void;
  onRetry: () => void;
}

export function PreviewStep({
  result,
  isPending,
  error,
  onBack,
  onCommit,
  onRetry,
}: PreviewStepProps) {
  const [filter, setFilter] = useState<'all' | 'invalid'>('all');

  const rows = useMemo(() => {
    if (!result) return [];
    if (filter === 'invalid') return result.rows.filter((r) => r.error !== null);
    return result.rows;
  }, [result, filter]);

  const visibleRows = rows.slice(0, 50);

  const downloadErrors = () => {
    if (!result) return;
    const errors = result.rows.filter((r) => r.error !== null);
    const csv = [
      ['row_number', 'error'],
      ...errors.map((r) => [String(r.row_number), r.error ?? '']),
    ]
      .map((row) =>
        row
          .map((v) =>
            v.includes(',') || v.includes('"') || v.includes('\n')
              ? `"${v.replace(/"/g, '""')}"`
              : v,
          )
          .join(','),
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-preview-errors-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isPending) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-small text-ink-muted">Validating your CSV…</p>
        <Skeleton className="h-20 w-full rounded-md" />
        <Skeleton className="h-64 w-full rounded-md" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-4 text-small">
          <strong className="font-medium text-ink block mb-1">Could not validate</strong>
          <p className="text-ink-muted">{error.message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="md" onClick={onBack}>
            Back
          </Button>
          <Button variant="primary" size="md" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const allValid = result.invalid === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-paper-raised border border-line rounded-md p-4">
          <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
            Total rows
          </div>
          <div className="mt-1 text-h2 font-display text-ink tabular-nums">{result.total}</div>
        </div>
        <div className="bg-paper-raised border border-line rounded-md p-4">
          <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
            Valid
          </div>
          <div className="mt-1 text-h2 font-display text-state-ok tabular-nums">{result.valid}</div>
        </div>
        <div className="bg-paper-raised border border-line rounded-md p-4">
          <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
            Invalid
          </div>
          <div
            className={`mt-1 text-h2 font-display tabular-nums ${
              result.invalid > 0 ? 'text-state-danger' : 'text-ink-muted'
            }`}
          >
            {result.invalid}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1 text-small rounded-md transition-colors duration-fast ${
              filter === 'all'
                ? 'bg-petrol/10 text-ink font-medium'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            All rows
          </button>
          <button
            type="button"
            onClick={() => setFilter('invalid')}
            className={`px-3 py-1 text-small rounded-md transition-colors duration-fast ${
              filter === 'invalid'
                ? 'bg-petrol/10 text-ink font-medium'
                : 'text-ink-muted hover:text-ink'
            }`}
            disabled={result.invalid === 0}
          >
            Only invalid
          </button>
        </div>
        {result.invalid > 0 ? (
          <Button variant="ghost" size="sm" onClick={downloadErrors}>
            <DownloadSimple size={14} weight="bold" />
            Download error report
          </Button>
        ) : null}
      </div>

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              <th className="w-16 px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Row
              </th>
              <th className="w-12 px-4 py-2.5" />
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Details
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => {
              const ok = r.error === null;
              return (
                <tr key={r.row_number} className="border-t border-line">
                  <td className="px-4 py-2.5 text-small tabular-nums text-ink-muted">
                    {r.row_number}
                  </td>
                  <td className="px-4 py-2.5">
                    {ok ? (
                      <CheckCircle size={16} weight="fill" className="text-state-ok" />
                    ) : (
                      <XCircle size={16} weight="fill" className="text-state-danger" />
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-small">
                    {ok ? (
                      <span className="text-ink">
                        {(r.parsed?.first_name as string) ?? ''} {(r.parsed?.last_name as string) ?? ''}
                        <span className="ml-2 text-caption text-ink-muted">
                          {(r.parsed?.stream_name as string) ?? 'no stream'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-state-danger">{r.error}</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length > 50 ? (
              <tr className="border-t border-line bg-paper-sunk">
                <td colSpan={3} className="px-4 py-2 text-caption text-ink-muted text-center">
                  Showing first 50 of {rows.length} rows. Full results are committed if you continue.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {!allValid ? (
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 text-small flex items-start gap-2">
          <Warning size={16} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
          <span>
            <strong className="font-medium text-ink">{result.invalid} row(s) will be skipped.</strong>{' '}
            The remaining {result.valid} row(s) will be imported. Invalid rows are listed in the error report.
          </span>
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="primary"
          size="md"
          onClick={onCommit}
          disabled={result.valid === 0}
        >
          Import {result.valid} student{result.valid === 1 ? '' : 's'}
        </Button>
      </div>
    </div>
  );
}