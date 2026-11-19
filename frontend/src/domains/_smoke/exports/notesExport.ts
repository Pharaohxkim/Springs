import type { CsvExportModel, XlsxExportModel } from '@/foundation/export';
import type { SmokeNote } from '../types';

export function notesCsv(notes: SmokeNote[]): CsvExportModel {
  return {
    filename: `notes-${new Date().toISOString().slice(0, 10)}.csv`,
    columns: [
      { key: 'title', label: 'Title' },
      { key: 'body', label: 'Body' },
      { key: 'created_at', label: 'Created' },
    ],
    rows: notes.map((n) => ({
      title: n.title,
      body: n.body,
      created_at: new Date(n.created_at).toISOString(),
    })),
  };
}

export function notesXlsx(notes: SmokeNote[]): XlsxExportModel {
  return {
    filename: `notes-${new Date().toISOString().slice(0, 10)}.xlsx`,
    sheetName: 'Notes',
    columns: [
      { key: 'title', label: 'Title', width: 200 },
      { key: 'body', label: 'Body', width: 400 },
      { key: 'created_at', label: 'Created', width: 160 },
    ],
    rows: notes.map((n) => ({
      title: n.title,
      body: n.body,
      created_at: new Date(n.created_at).toISOString(),
    })),
  };
}