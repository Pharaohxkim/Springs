import type { DocumentModel } from '@/foundation/documents';
import type { SmokeNote } from '../types';

export function buildNotesReport(notes: SmokeNote[]): DocumentModel {
  return {
    title: 'Notes Report',
    subtitle: 'All notes in the smoke domain',
    reference: `SSA-SMOKE-${new Date().toISOString().slice(0, 10)}`,
    meta: [
      { label: 'Count', value: String(notes.length) },
      { label: 'Generated', value: new Date().toLocaleDateString('en-GB', { timeZone: 'Africa/Nairobi' }) },
    ],
    blocks: [
      { type: 'paragraph', text: 'This report lists every note currently stored in the smoke domain.', emphasis: 'muted' },
      {
        type: 'table',
        columns: [
          { key: 'title', label: 'Title' },
          { key: 'body', label: 'Body' },
          { key: 'created', label: 'Created', mono: true, align: 'right' },
        ],
        rows: notes.map((n) => [
          n.title,
          n.body.slice(0, 80) + (n.body.length > 80 ? '…' : ''),
          new Date(n.created_at).toLocaleDateString('en-GB', { timeZone: 'Africa/Nairobi' }),
        ]),
      },
      { type: 'divider' },
      { type: 'paragraph', text: 'End of report.', emphasis: 'muted' },
      { type: 'signature', label: 'Prepared by', name: 'Springs Connect' },
    ],
  };
}