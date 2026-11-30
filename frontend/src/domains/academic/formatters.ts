const academicDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatAcademicDate(date: string): string {
  return academicDateFormatter.format(new Date(`${date}T00:00:00`));
}

export function formatAcademicTimestamp(timestamp: string): string {
  return academicDateFormatter.format(new Date(timestamp));
}

export function formatAcademicDateRange(startDate: string, endDate: string): string {
  return `${formatAcademicDate(startDate)} – ${formatAcademicDate(endDate)}`;
}

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(year)}-${month}-${day}`;
}

export function addDateDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${String(year)}-${month}-${day}`;
}
