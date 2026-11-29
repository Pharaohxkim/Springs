import { useMemo, useState } from 'react';
import { Button, Select } from '@/foundation/design';
import { CANONICAL_STUDENT_COLUMNS } from './template';

export interface MapStepProps {
  originalHeaders: string[];
  initialMapping: Record<string, string>;
  sampleRows: string[][];
  onBack: () => void;
  onContinue: (mapping: Record<string, string>) => void;
}

export function MapStep({
  originalHeaders,
  initialMapping,
  sampleRows,
  onBack,
  onContinue,
}: MapStepProps) {
  const [mapping, setMapping] = useState<Record<string, string>>(initialMapping);

  const canonicalOptions = useMemo(
    () => [
      { value: '', label: '— Do not import —' },
      ...CANONICAL_STUDENT_COLUMNS.map((c) => ({
        value: c.key,
        label: `${c.label}${c.required ? ' *' : ''}`,
      })),
    ],
    [],
  );

  const requiredMissing = CANONICAL_STUDENT_COLUMNS
    .filter((c) => c.required)
    .filter((c) => !Object.values(mapping).includes(c.key));

  const duplicateTargets = useMemo(() => {
    const seen = new Map<string, string[]>();
    for (const [source, target] of Object.entries(mapping)) {
      if (!target) continue;
      const arr = seen.get(target) ?? [];
      arr.push(source);
      seen.set(target, arr);
    }
    return Array.from(seen.entries()).filter(([, sources]) => sources.length > 1);
  }, [mapping]);

  const canContinue = requiredMissing.length === 0 && duplicateTargets.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-ink-muted">
        Match each column in your CSV to a field the school uses. Fields marked{' '}
        <span className="text-state-danger">*</span> are required. Unmapped columns are ignored.
      </p>

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-paper-sunk text-left">
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Your CSV column
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Sample value
              </th>
              <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium w-64">
                Maps to
              </th>
            </tr>
          </thead>
          <tbody>
            {originalHeaders.map((header, i) => {
              const sample = sampleRows[0]?.[i] ?? '';
              return (
                <tr key={header} className="border-t border-line">
                  <td className="px-4 py-2.5 text-small text-ink font-medium">{header}</td>
                  <td className="px-4 py-2.5 text-caption text-ink-muted truncate max-w-[200px]">
                    {sample || <span className="opacity-50">(empty)</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    <Select
                      value={mapping[header] ?? ''}
                      onValueChange={(v) => setMapping((m) => ({ ...m, [header]: v }))}
                      options={canonicalOptions}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {requiredMissing.length > 0 ? (
        <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-3 text-small">
          <strong className="font-medium text-ink">Missing required fields:</strong>{' '}
          <span className="text-state-danger">
            {requiredMissing.map((c) => c.label).join(', ')}
          </span>
        </div>
      ) : null}

      {duplicateTargets.length > 0 ? (
        <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 text-small">
          <strong className="font-medium text-ink">Duplicate targets:</strong>{' '}
          {duplicateTargets.map(([target, sources]) => (
            <div key={target} className="text-caption text-ink-muted">
              <span className="font-mono">{target}</span> ← {sources.join(', ')}
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="md" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="primary"
          size="md"
          disabled={!canContinue}
          onClick={() => onContinue(mapping)}
        >
          Preview
        </Button>
      </div>
    </div>
  );
}