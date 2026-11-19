import type { CsvExportModel } from './types';

function escapeCell(value: string): string {
  if (value === '') return '';
  // Wrap in quotes if it contains comma, quote, newline, or leading/trailing space
  if (/[",\r\n]/.test(value) || /^\s|\s$/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildCsv(model: CsvExportModel): string {
  const header = model.columns.map((c) => escapeCell(c.label)).join(',');
  const rows = model.rows.map((row) =>
    model.columns.map((c) => escapeCell(String(row[c.key] ?? ''))).join(','),
  );
  return [header, ...rows].join('\r\n');
}

export function downloadCsv(model: CsvExportModel): void {
  const csv = buildCsv(model);
  // UTF-8 BOM so Excel handles accented characters
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = model.filename.endsWith('.csv') ? model.filename : `${model.filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}