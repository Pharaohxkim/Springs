/**
 * Parse a CSV string into an array of raw rows (Record<string, string>).
 * First row is treated as the header.
 *
 * Handles:
 *  - quoted fields ("value, with comma")
 *  - escaped quotes ("value ""with quotes""")
 *  - newlines within quoted fields
 *  - CRLF and LF line endings
 *  - trailing/leading whitespace preserved inside quotes
 */
export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = tokenize(text);
  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headerRow = lines[0] ?? [];
  const dataRows = lines.slice(1);
  const headers = headerRow.map((h) => h.trim());

  const rows: Record<string, string>[] = [];
  for (const cells of dataRows) {
    if (cells.length === 1 && cells[0] === '') continue; // skip empty trailing lines
    const row: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      if (header !== undefined) row[header] = cells[i] ?? '';
    }
    rows.push(row);
  }

  return { headers, rows };
}

/** Returns the CSV template (header + sample row) for a definition. */
export function buildTemplate(columns: { key: string; label: string }[]): string {
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const sample = columns.map((c) => escapeCell(`<${c.label}>`)).join(',');
  return [header, sample].join('\r\n');
}

function escapeCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Tokenizes a CSV string into rows of cells, honoring quoting rules. */
function tokenize(text: string): string[][] {
  const rows: string[][] = [];
  let cells: string[] = [];
  let current = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      current += ch;
      i++;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      i++;
      continue;
    }

    if (ch === ',') {
      cells.push(current);
      current = '';
      i++;
      continue;
    }

    if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      cells.push(current);
      rows.push(cells);
      cells = [];
      current = '';
      i++;
      continue;
    }

    if (ch === '\n') {
      cells.push(current);
      rows.push(cells);
      cells = [];
      current = '';
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  // Trailing content
  if (current.length > 0 || cells.length > 0) {
    cells.push(current);
    rows.push(cells);
  }

  return rows;
}