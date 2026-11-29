import { useRef, useState } from 'react';
import { UploadSimple, FileCsv, DownloadSimple } from '@phosphor-icons/react';
import { Button } from '@/foundation/design';
import { downloadTemplate } from './template';

export interface UploadStepProps {
  onFilePicked: (file: File, text: string) => void;
  onBack?: () => void;
}

export function UploadStep({ onFilePicked, onBack }: UploadStepProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ name: string; size: number; rows: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a CSV file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File is larger than 10 MB.');
      return;
    }
    const text = await file.text();
    const rows = text.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
    if (rows < 2) {
      setError('The file is empty or has only a header row.');
      return;
    }
    setPicked({ name: file.name, size: file.size, rows: rows - 1 });
    onFilePicked(file, text);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-small text-ink-muted">
          Upload a CSV of students. Required columns: first name, last name, date of birth, gender.
          Guardian columns are optional.
        </p>
        <Button variant="ghost" size="sm" onClick={downloadTemplate}>
          <DownloadSimple size={14} weight="bold" />
          Download template
        </Button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.currentTarget.classList.add('border-petrol', 'bg-petrol/5');
        }}
        onDragLeave={(e) => {
          e.currentTarget.classList.remove('border-petrol', 'bg-petrol/5');
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.currentTarget.classList.remove('border-petrol', 'bg-petrol/5');
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        onClick={() => fileRef.current?.click()}
        className="border-2 border-dashed border-line rounded-md p-10 text-center cursor-pointer transition-colors duration-fast hover:border-petrol hover:bg-petrol/5"
      >
        <UploadSimple size={36} className="text-ink-muted mx-auto mb-3" />
        <p className="text-small font-medium text-ink">Drop a CSV here, or click to browse</p>
        <p className="text-caption text-ink-muted mt-1">Max 10 MB · One row per student</p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {picked ? (
        <div className="rounded-md border border-line bg-paper-raised p-4 flex items-start gap-3">
          <FileCsv size={24} className="text-petrol shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-small font-medium text-ink truncate">{picked.name}</div>
            <div className="text-caption text-ink-muted mt-0.5 tabular-nums">
              {(picked.size / 1024).toFixed(1)} KB · {picked.rows} row{picked.rows === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="text-small text-state-danger">{error}</p>
      ) : null}

      {onBack ? (
        <div className="flex justify-end">
          <Button variant="secondary" size="md" onClick={onBack}>
            Cancel
          </Button>
        </div>
      ) : null}
    </div>
  );
}