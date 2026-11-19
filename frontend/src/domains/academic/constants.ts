// academic constants
export const TERM_SEQUENCE_LABELS = ['First Term', 'Second Term', 'Third Term'] as const;

export const DEFAULT_YEAR_NAME_PREFIX = 'Academic Year';

export const EVENT_VISIBILITY_LABELS: Record<string, string> = {
  all: 'Everyone',
  staff: 'Staff only',
  admin: 'Admin only',
};

export const TERM_EDITING_WINDOW_LABELS: Record<string, string> = {
  full: 'All fields editable',
  end_date_only: 'Only end date editable (term has started)',
  read_only: 'Read only (term is closed)',
};

export function suggestYearName(): string {
  const current = new Date().getFullYear();
  return `${DEFAULT_YEAR_NAME_PREFIX} ${current}`;
}