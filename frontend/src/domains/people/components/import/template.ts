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
    .map((row) => row.map((c) => escape(String(c))).join(','))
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

/**
 * Very simple CSV header parser. Splits on comma, strips quotes.
 * Sufficient for header-only parsing when headers don't contain escaped
 * commas. If a header contains a comma, admin can rename before uploading.
 */
export function parseCsvHeaders(text: string): string[] {
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  return firstLine.split(',').map((h) => h.trim().replace(/^"(.*)"$/, '$1'));
}

/**
 * Rewrites the header line of a CSV using the provided mapping
 * (original header name → canonical key). Data rows are untouched.
 */
export function transformHeaderLine(text: string, mapping: Record<string, string>): string {
  const lines = text.split(/\r?\n/);
  if (lines.length === 0) return text;
  const original = lines[0].split(',').map((h) => h.trim().replace(/^"(.*)"$/, '$1'));
  const rewritten = original.map((h) => mapping[h] ?? h);
  lines[0] = rewritten.map((h) => (h.includes(',') || h.includes('"') ? `"${h.replace(/"/g, '""')}"` : h)).join(',');
  return lines.join('\n');
}

export const CANONICAL_STUDENT_COLUMNS: Array<{ key: string; label: string; required: boolean }> = [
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