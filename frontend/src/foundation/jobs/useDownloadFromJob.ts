import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { submitJob } from '../data/jobs.data';
import type { Job } from '../types';

const BUCKET = 'suzzie-springs-documents';
const DOWNLOAD_TIMEOUT_MS = 30_000;
const POLL_MS = 2000;

async function waitForJob(jobId: string): Promise<Job> {
  const startedAt = Date.now();
  while (true) {
    const { data, error } = await supabase
      .from('jobs')
      .select('id, kind, status, params, result, error, attempts, max_attempts, created_at, started_at, completed_at')
      .eq('id', jobId)
      .single();
    if (error) throw error;
    const job = data as Job;
    if (job.status === 'done') return job;
    if (job.status === 'failed') throw new Error(job.error ?? 'Job failed');
    if (job.status === 'cancelled') throw new Error('Cancelled');
    if (Date.now() - startedAt > DOWNLOAD_TIMEOUT_MS) {
      throw new Error(
        'The export is still being prepared. The backend worker may not be running.',
      );
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

async function downloadFromPath(path: string, filename: string): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
  if (error) throw error;
  // Trigger browser download
  const a = document.createElement('a');
  a.href = data.signedUrl;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function useDownloadFromJob() {
  return useMutation({
    mutationFn: async ({
      kind,
      params,
      filename,
    }: {
      kind: 'render_pdf' | 'render_xlsx';
      params: Record<string, unknown>;
      filename: string;
    }) => {
      const jobId = await submitJob(kind, params);
      const job = await waitForJob(jobId);
      if (!job.result?.storage_path) throw new Error('Job completed without a file');
      await downloadFromPath(job.result.storage_path, filename);
    },
  });
}