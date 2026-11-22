import { useMemo, useRef, useState } from 'react';
import { UploadSimple, CheckCircle, XCircle, ArrowRight } from '@phosphor-icons/react';
import { Sheet } from '@/foundation/design/overlays/Sheet';
import { Button } from '@/foundation/design/primitives/Button';
import { StampBadge } from '@/foundation/design/primitives/Badge';
import { ProgressBar } from '@/foundation/design/primitives/ProgressBar';
import { useToast } from '@/foundation/design/overlays/Toast';
import { parseCsv, buildTemplate } from './parse';
import type { ImportDefinition, ImportRow } from './types';

interface ImportWizardProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  definition: ImportDefinition<T>;
}

type Stage = 'upload' | 'preview' | 'committing' | 'done';

export function ImportWizard<T>({ open, onOpenChange, definition }: ImportWizardProps<T>) {
  const [stage, setStage] = useState<Stage>('upload');
  const [filename, setFilename] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow<T>[]>([]);
  const [commitProgress, setCommitProgress] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const reset = () => {
    setStage('upload');
    setFilename(null);
    setRows([]);
    setCommitProgress(0);
  };

  const handleClose = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleFile = async (file: File) => {
    const text = await file.text();
    const { rows: rawRows } = parseCsv(text);

    const parsed: ImportRow<T>[] = rawRows.map((raw, i) => {
      try {
        const obj = definition.parse(raw);
        definition.schema.parse(obj);
        return { rowNumber: i + 2, raw, parsed: obj, error: null, state: 'valid' };
      } catch (err) {
        return {
          rowNumber: i + 2,
          raw,
          parsed: null,
          error: err instanceof Error ? err.message : 'Invalid row',
          state: 'invalid',
        };
      }
    });

    setFilename(file.name);
    setRows(parsed);
    setStage('preview');
  };

  const handleCommit = async () => {
    const validRows = rows.filter((r) => r.state === 'valid');
    if (validRows.length === 0) {
      toast.error('Nothing to commit', 'No valid rows in the file.');
      return;
    }
    setStage('committing');

    let committed = 0;
    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      const row = updated[i];
      if (!row || row.state !== 'valid' || row.parsed === null) continue;
      updated[i] = { ...row, state: 'committing' };
      setRows([...updated]);
      try {
        await definition.commit(row.parsed);
        updated[i] = { ...row, state: 'committed' };
        committed++;
      } catch (err) {
        updated[i] = {
          ...row,
          state: 'failed',
          error: err instanceof Error ? err.message : 'Commit failed',
        };
      }
      setCommitProgress(Math.round(((i + 1) / updated.length) * 100));
      setRows([...updated]);
    }

    setStage('done');
    toast.success('Import complete', `${committed} of ${validRows.length} rows committed.`);
  };

  const downloadTemplate = () => {
    const csv = buildTemplate(definition.columns.map((c) => ({ key: c.key, label: c.label })));
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${definition.kind}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = useMemo(() => {
    const total = rows.length;
    const valid = rows.filter((r) => r.state === 'valid').length;
    const invalid = rows.filter((r) => r.state === 'invalid').length;
    const committed = rows.filter((r) => r.state === 'committed').length;
    const failed = rows.filter((r) => r.state === 'failed').length;
    return { total, valid, invalid, committed, failed };
  }, [rows]);

  return (
    <Sheet open={open} onOpenChange={handleClose} title={`Import ${definition.label}`} side="right" width="lg">
      {stage === 'upload' && (
        <div className="flex flex-col gap-6">
          {definition.description && (
            <p className="text-small text-ink-muted">{definition.description}</p>
          )}
          <div
            className="border-2 border-dashed border-line rounded-md p-8 text-center cursor-pointer hover:border-line-strong transition-colors"
            onClick={() => fileInput.current?.click()}
          >
            <UploadSimple size={32} weight="regular" className="text-ink-muted mx-auto" />
            <p className="text-body text-ink mt-2">Choose a CSV file</p>
            <p className="text-caption text-ink-muted mt-1">or drag and drop</p>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
          </div>
          <div className="flex items-center justify-between text-small">
            <span className="text-ink-muted">Need a template?</span>
            <button
              type="button"
              onClick={downloadTemplate}
              className="text-brass hover:underline"
            >
              Download sample CSV
            </button>
          </div>
        </div>
      )}

      {stage === 'preview' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-small text-ink">
              {filename} · {summary.total} rows
            </p>
            <StampBadge tone={summary.invalid === 0 ? 'success' : 'warning'}>
              {summary.invalid === 0 ? 'All valid' : `${summary.invalid} invalid`}
            </StampBadge>
          </div>

          <div className="border border-line rounded-md max-h-[400px] overflow-y-auto">
            <table className="w-full text-small">
              <thead className="bg-paper-sunk sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2 text-micro uppercase tracking-[0.06em] text-ink-muted w-12">
                    #
                  </th>
                  {definition.columns.slice(0, 4).map((c) => (
                    <th key={c.key} className="text-left px-3 py-2 text-micro uppercase tracking-[0.06em] text-ink-muted">
                      {c.label}
                    </th>
                  ))}
                  <th className="text-left px-3 py-2 text-micro uppercase tracking-[0.06em] text-ink-muted w-24">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-line">
                    <td className="px-3 py-2 tabular text-ink-muted">{row.rowNumber}</td>
                    {definition.columns.slice(0, 4).map((c) => (
                      <td key={c.key} className="px-3 py-2 text-ink truncate max-w-[200px]">
                        {row.raw[c.key] ?? ''}
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      {row.state === 'valid' && <CheckCircle size={16} className="text-state-ok" />}
                      {row.state === 'invalid' && (
                        <span title={row.error ?? ''}>
                          <XCircle size={16} className="text-state-danger" />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {summary.invalid > 0 && (
            <div className="bg-state-danger/5 border border-state-danger/30 rounded-md p-3">
              <p className="text-small text-state-danger font-medium">
                {summary.invalid} rows have errors and will be skipped
              </p>
              <ul className="mt-2 text-caption text-state-danger space-y-0.5">
                {rows
                  .filter((r) => r.state === 'invalid')
                  .slice(0, 5)
                  .map((r) => (
                    <li key={r.rowNumber}>
                      Row {r.rowNumber}: {r.error}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2 mt-2">
            <Button variant="ghost" onClick={reset}>
              Back
            </Button>
            <Button
              variant="primary"
              onClick={() => void handleCommit()}
              disabled={summary.valid === 0}
            >
              Import {summary.valid} valid row{summary.valid === 1 ? '' : 's'}
              <ArrowRight size={14} weight="bold" />
            </Button>
          </div>
        </div>
      )}

      {stage === 'committing' && (
        <div className="flex flex-col gap-4 py-8">
          <p className="text-body text-ink text-center">Committing rows…</p>
          <ProgressBar value={commitProgress} />
          <p className="text-small text-ink-muted text-center">
            {summary.committed} committed, {summary.failed} failed
          </p>
        </div>
      )}

      {stage === 'done' && (
        <div className="flex flex-col gap-4">
          <div className="text-center py-6">
            <CheckCircle size={48} weight="regular" className="text-state-ok mx-auto" />
            <p className="font-display text-h3 mt-3">
              {summary.committed} of {summary.total} rows committed
            </p>
            {summary.failed > 0 && (
              <p className="text-small text-state-danger mt-1">{summary.failed} rows failed</p>
            )}
          </div>
          <div className="flex justify-center">
            <Button variant="secondary" onClick={() => handleClose(false)}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}