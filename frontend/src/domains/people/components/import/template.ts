/**
 * Generates a CSV template with the importable columns and 3 sample rows.
 * Client-side only. Sent to backend after the admin downloads and edits it.
 */
export function buildStudentTemplate(): string {
  const headers = [
    'first_name', 'last_name', 'other_names',
    'date_of_birth', 'gender',
    'admission_number', 'nationality', 'religion',
    'phone', 'email',
    'address_line', 'address_city', 'address_county', 'postal_code',
    'grade_name', 'stream_name', 'enrolled_on',
    'previous_school', 'medical_notes', 'medical_alert',
    'guardian_full_name', 'guardian_primary_phone', 'guardian_email', 'guardian_relationship',
  ];

  const rows = [
    [
      'Amara', 'Njoroge', '',
      '2018-01-12', 'female',
      '', 'Kenyan', 'Christian',
      '', '',
      '42 Kenyatta Road', 'Nairobi', 'Nairobi', '00100',
      'Grade 1', 'Grade 1 · A', '2025-01-06',
      '', 'Peanut allergy. Asthma inhaler in bag.', 'yes',
      'Mary Njoroge', '+254 712 345 678', 'mary@example.com', 'mother',
    ],
    [
      'Brian', 'Omondi', '',
      '2018-03-15', 'male',
      '', 'Kenyan', '',
      '', '',
      '', '', '', '',
      'Grade 1', 'Grade 1 · B', '2025-01-06',
      '', '', 'no',
      'Mary Njoroge', '+254 712 345 678', '', 'guardian',
    ],
    [
      'Cynthia', 'Wanjiku', '',
      '2017-07-22', 'female',
      '', 'Kenyan', '',
      '', '',
      '', '', '', '',
      'Grade 2', '', '2025-01-06',
      '', '', 'no',
      '', '', '', '',
    ],
  ];

  const escape = (v: string) => {
    if (v.includes(',') || v.includes('"') || v.includes('\n')) {
      return `"${v.replace(/"/g, '""')}"`;
    }
    return v;
  };

  return [headers, ...rows]
    .map((row) => row.map((c) => escape(c)).join(','))
    .join('\n');
}

export function downloadTemplate(): void {
  const blob = new Blob([buildStudentTemplate()], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `students-template-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseCsvRows(text: string, maxRows = Number.POSITIVE_INFINITY): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let inQuotes = false;

  for (let i = 0; i < text.length && rows.length < maxRows; i += 1) {
    const character = text[i];
    if (character === undefined) continue;
    if (character === '"') {
      if (inQuotes && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (character === ',' && !inQuotes) {
      row.push(value);
      value = '';
    } else if ((character === '\r' || character === '\n') && !inQuotes) {
      row.push(value);
      value = '';
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      if (character === '\r' && text[i + 1] === '\n') i += 1;
    } else {
      value += character;
    }
  }

  if (rows.length < maxRows && (row.length > 0 || value.length > 0)) {
    row.push(value);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

/**
 * Parses the first CSV record so quoted commas and escaped quotes stay intact.
 */
export function parseCsvHeaders(text: string): string[] {
  const headers = parseCsvRows(text, 1)[0] ?? [];
  return headers.map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, '') : header).trim(),
  );
}

/**
 * Rewrites the header line of a CSV using the provided mapping
 * (original header name → canonical key). Data rows are untouched.
 */
export function transformHeaderLine(text: string, mapping: Record<string, string>): string {
  const original = parseCsvHeaders(text);
  if (original.length === 0) return text;

  let inQuotes = false;
  let headerEnd = text.length;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((text[i] === '\r' || text[i] === '\n') && !inQuotes) {
      headerEnd = i;
      break;
    }
  }

  const lineEnding: string = text.slice(headerEnd).startsWith('\r\n')
    ? '\r\n'
    : text[headerEnd] === '\n' || text[headerEnd] === '\r'
      ? text[headerEnd] ?? ''
      : '';
  const bodyStart = headerEnd + lineEnding.length;
  const rewritten = original.map((header) => mapping[header] ?? header);
  const encoded = rewritten
    .map((header) =>
      header.includes(',') || header.includes('"') || header.includes('\n') || header.includes('\r')
        ? `"${header.replace(/"/g, '""')}"`
        : header,
    )
    .join(',');

  return `${encoded}${lineEnding}${text.slice(bodyStart)}`;
}

export const CANONICAL_STUDENT_COLUMNS: { key: string; label: string; required: boolean }[] = [
  { key: 'first_name', label: 'First name', required: true },
  { key: 'last_name', label: 'Last name', required: true },
  { key: 'date_of_birth', label: 'Date of birth (YYYY-MM-DD)', required: true },
  { key: 'gender', label: 'Gender', required: true },
  { key: 'other_names', label: 'Other names', required: false },
  { key: 'admission_number', label: 'Admission number', required: false },
  { key: 'nationality', label: 'Nationality', required: false },
  { key: 'religion', label: 'Religion', required: false },
  { key: 'phone', label: 'Student phone', required: false },
  { key: 'email', label: 'Student email', required: false },
  { key: 'address_line', label: 'Address line', required: false },
  { key: 'address_city', label: 'City', required: false },
  { key: 'address_county', label: 'County', required: false },
  { key: 'postal_code', label: 'Postal code', required: false },
  { key: 'grade_name', label: 'Grade name', required: false },
  { key: 'stream_name', label: 'Stream name', required: false },
  { key: 'enrolled_on', label: 'Enrolled on (YYYY-MM-DD)', required: false },
  { key: 'previous_school', label: 'Previous school', required: false },
  { key: 'medical_notes', label: 'Medical notes', required: false },
  { key: 'medical_alert', label: 'Medical alert (yes/no)', required: false },
  { key: 'guardian_full_name', label: 'Guardian full name', required: false },
  { key: 'guardian_primary_phone', label: 'Guardian primary phone', required: false },
  { key: 'guardian_email', label: 'Guardian email', required: false },
  { key: 'guardian_relationship', label: 'Guardian relationship', required: false },
];

/**
 * Best-effort auto-mapping. Matches on lowercase, trimmed, snake_case forms.
 * If a header is already a canonical key, it maps to itself.
 */
export function autoDetectMapping(headers: string[]): Record<string, string> {
  const canonical = new Set(CANONICAL_STUDENT_COLUMNS.map((c) => c.key));
  const mapping: Record<string, string> = {};

  const aliases: Record<string, string> = {
    'first name': 'first_name',
    firstname: 'first_name',
    'given name': 'first_name',
    'last name': 'last_name',
    lastname: 'last_name',
    surname: 'last_name',
    'family name': 'last_name',
    'other names': 'other_names',
    othernames: 'other_names',
    'middle name': 'other_names',
    'date of birth': 'date_of_birth',
    dob: 'date_of_birth',
    birthdate: 'date_of_birth',
    sex: 'gender',
    'admission number': 'admission_number',
    'adm no': 'admission_number',
    adm: 'admission_number',
    'grade name': 'grade_name',
    grade: 'grade_name',
    'stream name': 'stream_name',
    stream: 'stream_name',
    'guardian name': 'guardian_full_name',
    'parent name': 'guardian_full_name',
    'guardian phone': 'guardian_primary_phone',
    'parent phone': 'guardian_primary_phone',
    'guardian relationship': 'guardian_relationship',
    relationship: 'guardian_relationship',
  };

  for (const raw of headers) {
    const lower = raw.toLowerCase().trim();
    const snake = lower.replace(/\s+/g, '_');
    if (canonical.has(lower)) {
      mapping[raw] = lower;
    } else if (canonical.has(snake)) {
      mapping[raw] = snake;
    } else if (aliases[lower]) {
      mapping[raw] = aliases[lower];
    } else {
      mapping[raw] = ''; // explicitly unmapped
    }
  }

  return mapping;
}