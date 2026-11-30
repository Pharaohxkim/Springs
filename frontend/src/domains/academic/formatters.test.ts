import { describe, expect, it } from 'vitest';
import {
  addDateDays,
  formatAcademicTimestamp,
  formatLocalDateKey,
} from './formatters';

describe('Academic date helpers', () => {
  it('formats a local date without converting it through UTC', () => {
    expect(formatLocalDateKey(new Date(2025, 2, 1))).toBe('2025-03-01');
  });

  it('advances date-only values across leap day', () => {
    expect(addDateDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDateDays('2024-02-29', 1)).toBe('2024-03-01');
  });

  it('uses the Academic date format for timestamps', () => {
    expect(formatAcademicTimestamp('2025-01-03T12:00:00Z')).toBe('03 Jan 2025');
  });
});
