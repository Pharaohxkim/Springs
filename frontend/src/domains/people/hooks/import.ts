import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

/**
 * Base URL of the Python compute plane. Must be reachable from the browser
 * and accept a Supabase user JWT in the Authorization header. If the
 * deployment requires an Edge Function wrapper, adjust this constant.
 */
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? '';

async function authHeaders(): Promise<HeadersInit> {
  const { supabase } = await import('@/lib/supabase');
  const { data } = await supabase.auth.getSession();
  const jwt = data.session?.access_token;
  if (!jwt) throw new Error('Not authenticated');
  return { Authorization: `Bearer ${jwt}` };
}

export interface ImportPreviewRow {
  row_number: number;
  raw: Record<string, unknown>;
  parsed: Record<string, unknown> | null;
  error: string | null;
}

export interface ImportPreviewResult {
  total: number;
  valid: number;
  invalid: number;
  rows: ImportPreviewRow[];
}

export interface ImportBatch {
  id: string;
  school_id: string;
  user_id: string;
  import_kind: string;
  filename: string | null;
  rows_total: number;
  rows_committed: number;
  rows_failed: number;
  errors: Array<{ row_number: number; error: string }> | null;
  status: 'pending' | 'running' | 'validated' | 'committed' | 'failed' | 'discarded';
  created_at: string;
  completed_at: string | null;
  file_path: string | null;
  file_bytes: number | null;
}

export function usePreviewImport() {
  return useMutation<ImportPreviewResult, Error, { file: File; kind: string }>({
    mutationFn: async ({ file, kind }) => {
      const headers = await authHeaders();
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file);
      const res = await fetch(`${BACKEND_URL}/imports/preview`, {
        method: 'POST',
        headers,
        body: form,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Preview failed (${res.status}): ${text.slice(0, 200)}`);
      }
      return (await res.json()) as ImportPreviewResult;
    },
  });
}

export function useCommitImport() {
  return useMutation<{ batch_id: string }, Error, { file: File; kind: string }>({
    mutationFn: async ({ file, kind }) => {
      const headers = await authHeaders();
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file);
      const res = await fetch(`${BACKEND_URL}/imports/commit`, {
        method: 'POST',
        headers,
        body: form,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Commit failed (${res.status}): ${text.slice(0, 200)}`);
      }
      return (await res.json()) as { batch_id: string };
    },
  });
}

export function useImportBatch(
  batchId: string | null,
  options: { pollWhileActive?: boolean } = { pollWhileActive: true },
) {
  const [pollInterval, setPollInterval] = useState<number | false>(2000);
  const stoppedRef = useRef(false);

  useEffect(() => {
    stoppedRef.current = false;
  }, [batchId]);

  return useQuery<ImportBatch>({
    queryKey: ['people', 'import-batch', batchId],
    enabled: !!batchId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!options.pollWhileActive) return false;
      if (status === 'committed' || status === 'failed' || status === 'discarded') {
        return false;
      }
      return pollInterval;
    },
    queryFn: async () => {
      const headers = await authHeaders();
      const res = await fetch(`${BACKEND_URL}/imports/batches/${batchId}`, { headers });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Fetch failed (${res.status}): ${text.slice(0, 200)}`);
      }
      return (await res.json()) as ImportBatch;
    },
  });
}

export function downloadErrorReport(batch: ImportBatch): void {
  const errors = batch.errors ?? [];
  if (errors.length === 0) return;
  const rows = [['row_number', 'error'], ...errors.map((e) => [String(e.row_number), e.error])];
  const escape = (v: string) =>
    v.includes(',') || v.includes('"') || v.includes('\n') ? `"${v.replace(/"/g, '""')}"` : v;
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `import-errors-${batch.id.slice(0, 8)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}