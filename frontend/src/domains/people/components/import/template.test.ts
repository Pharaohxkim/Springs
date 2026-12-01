import { describe, expect, it } from 'vitest';
import { parseCsvHeaders, parseCsvRows, transformHeaderLine } from './template';

describe('student import CSV helpers', () => {
  it('keeps quoted commas, escaped quotes, and embedded newlines within their fields', () => {
    expect(
      parseCsvRows('name,notes\r\n"Ada Lovelace","Likes, tea"\r\n"Linus","A ""quote"""\r\n'),
    ).toEqual([
      ['name', 'notes'],
      ['Ada Lovelace', 'Likes, tea'],
      ['Linus', 'A "quote"'],
    ]);

    expect(parseCsvRows('name,notes\n"Ada\nLovelace","First line\nSecond line"\n', 2)).toEqual([
      ['name', 'notes'],
      ['Ada\nLovelace', 'First line\nSecond line'],
    ]);
  });

  it('maps headers with quoted commas and preserves the original body and line endings', () => {
    const csv = '"Student, full name",Notes\r\n"Ada Lovelace","Likes, tea"\r\n';

    expect(parseCsvHeaders(csv)).toEqual(['Student, full name', 'Notes']);
    expect(
      transformHeaderLine(csv, {
        'Student, full name': 'full_name',
        Notes: 'medical_notes',
      }),
    ).toBe('full_name,medical_notes\r\n"Ada Lovelace","Likes, tea"\r\n');
  });
});
