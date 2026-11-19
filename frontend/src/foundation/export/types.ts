import type { DocumentModel } from '@/foundation/documents/types';

export type ExportFormat = 'pdf' | 'xlsx' | 'csv';

export interface CsvExportModel {
  filename: string;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number>[];
}

export interface PdfExportModel {
  filename: string;
  document: DocumentModel;
}

export interface XlsxExportModel {
  filename: string;
  sheetName: string;
  columns: { key: string; label: string; width?: number; format?: 'text' | 'number' | 'currency' }[];
  rows: Record<string, string | number>[];
}