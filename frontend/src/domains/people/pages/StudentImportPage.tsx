import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, useToast } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { UploadStep } from '../components/import/UploadStep';
import { MapStep } from '../components/import/MapStep';
import { PreviewStep } from '../components/import/PreviewStep';
import { RunStep } from '../components/import/RunStep';
import {
  autoDetectMapping,
  parseCsvHeaders,
  transformHeaderLine,
} from '../components/import/template';
import {
  usePreviewImport,
  useCommitImport,
  useImportBatch,
} from '../hooks/import';

type Phase = 'upload' | 'map' | 'preview' | 'run';

const STEPS: Array<{ id: Phase; label: string }> = [
  { id: 'upload', label: 'Upload' },
  { id: 'map', label: 'Map columns' },
  { id: 'preview', label: 'Preview' },
  { id: 'run', label: 'Import' },
];

export default function StudentImportPage() {
  const nav = useNavigate();
  const toast = useToast();

  const [phase, setPhase] = useState<Phase>('upload');
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalText, setOriginalText] = useState<string>('');
  const [originalHeaders, setOriginalHeaders] = useState<string[]>([]);
  const [sampleRows, setSampleRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [transformedText, setTransformedText] = useState<string>('');

  const preview = usePreviewImport();
  const commit = useCommitImport();
  const [batchId, setBatchId] = useState<string | null>(null);
  const batch = useImportBatch(batchId);

  const phaseIndex = STEPS.findIndex((s) => s.id === phase);

  const onFilePicked = (file: File, text: string) => {
    setOriginalFile(file);
    setOriginalText(text);
    const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
    const headers = parseCsvHeaders(text);
    setOriginalHeaders(headers);
    const dataLines = lines.slice(1, 4);
    setSampleRows(dataLines.map((l) => l.split(',').map((c) => c.trim().replace(/^"(.*)"$/, '$1'))));
    setMapping(autoDetectMapping(headers));
    setPhase('map');
  };

  const onMappingContinue = (m: Record<string, string>) => {
    setMapping(m);
    const transformed = transformHeaderLine(originalText, m);
    setTransformedText(transformed);
    const blob = new Blob([transformed], { type: 'text/csv' });
    const file = new File([blob], originalFile?.name ?? 'import.csv', { type: 'text/csv' });
    preview.mutate(
      { file, kind: 'students' },
      { onSuccess: () => setPhase('preview') },
    );
  };

  const onPreviewBack = () => {
    preview.reset();
    setPhase('map');
  };

  const onPreviewRetry = () => {
    const blob = new Blob([transformedText], { type: 'text/csv' });
    const file = new File([blob], originalFile?.name ?? 'import.csv', { type: 'text/csv' });
    preview.mutate({ file, kind: 'students' });
  };

  const onCommit = () => {
    const blob = new Blob([transformedText], { type: 'text/csv' });
    const file = new File([blob], originalFile?.name ?? 'import.csv', { type: 'text/csv' });
    setPhase('run');
    commit.mutate(
      { file, kind: 'students' },
      {
        onSuccess: (res) => {
          setBatchId(res.batch_id);
          toast.info('Import queued', 'Processing in the background.');
        },
        onError: (err) => {
          toast.error('Import could not start', err.message);
        },
      },
    );
  };

  const reset = () => {
    setPhase('upload');
    setOriginalFile(null);
    setOriginalText('');
    setOriginalHeaders([]);
    setSampleRows([]);
    setMapping({});
    setTransformedText('');
    setBatchId(null);
    preview.reset();
    commit.reset();
  };

  const subtitle = useMemo(() => {
    switch (phase) {
      case 'upload':
        return 'Upload a CSV of students.';
      case 'map':
        return 'Match your CSV columns to the school fields.';
      case 'preview':
        return 'Validate before committing. Invalid rows are skipped.';
      case 'run':
        return 'Import in progress.';
    }
  }, [phase]);

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="Import students"
        subtitle={subtitle}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Students', to: '/people/students' },
          { label: 'Import' },
        ]}
        actions={
          phase !== 'upload' && phase !== 'run' ? (
            <button
              type="button"
              onClick={() => nav('/people/students')}
              className="text-caption text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
          ) : null
        }
      />

      <ol className="flex items-center gap-2 mb-8">
        {STEPS.map((step, i) => {
          const isDone = i < phaseIndex;
          const isCurrent = i === phaseIndex;
          return (
            <li key={step.id} className="flex items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-pill text-caption font-medium ${
                  isDone
                    ? 'bg-petrol text-ink-inverse'
                    : isCurrent
                      ? 'bg-petrol/15 text-ink border border-petrol/40'
                      : 'bg-paper-sunk text-ink-muted'
                }`}
              >
                {isDone ? '✓' : i + 1}
              </span>
              <span
                className={`text-small ${isCurrent ? 'text-ink font-medium' : 'text-ink-muted'}`}
              >
                {step.label}
              </span>
              {i < STEPS.length - 1 ? (
                <span className="mx-1 text-ink-faint">/</span>
              ) : null}
            </li>
          );
        })}
      </ol>

      <section className="bg-paper-raised border border-line rounded-md p-6">
        {phase === 'upload' ? (
          <UploadStep onFilePicked={onFilePicked} onBack={() => nav('/people/students')} />
        ) : null}
        {phase === 'map' ? (
          <MapStep
            originalHeaders={originalHeaders}
            initialMapping={mapping}
            sampleRows={sampleRows}
            onBack={() => setPhase('upload')}
            onContinue={onMappingContinue}
          />
        ) : null}
        {phase === 'preview' ? (
          <PreviewStep
            result={preview.data ?? null}
            isPending={preview.isPending}
            error={preview.error}
            onBack={onPreviewBack}
            onRetry={onPreviewRetry}
            onCommit={onCommit}
          />
        ) : null}
        {phase === 'run' ? (
          <RunStep
            batch={batch.data}
            isCommitting={commit.isPending}
            commitError={commit.error}
            onReset={reset}
          />
        ) : null}
      </section>
    </PageWrapper>
  );
}