export const EXAM_TYPE_LABELS: Record<string, string> = {
  opener: 'Opener',
  midterm: 'Midterm',
  end_of_term: 'End of Term',
  end_of_year: 'End of Year',
};

export const EXAM_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  entry_open: 'Entry Open',
  entry_closed: 'Entry Closed',
  review_in_progress: 'Review In Progress',
  published: 'Published',
  cancelled: 'Cancelled',
};

export const EXAM_STATUS_TONES: Record<
  string,
  'neutral' | 'success' | 'warning' | 'danger' | 'draft' | 'info'
> = {
  draft: 'draft',
  scheduled: 'warning',
  entry_open: 'info',
  entry_closed: 'warning',
  review_in_progress: 'warning',
  published: 'success',
  cancelled: 'danger',
};

// Append:

export const STATE_TRANSITIONS: Record<
  string,
  Array<{ to: string; label: string; requiresReason?: boolean; permission?: string; requiresReadiness?: 'close' | 'open' }>
> = {
  draft: [
    { to: 'scheduled', label: 'Schedule exam' },
    { to: 'cancelled', label: 'Cancel exam', requiresReason: true },
  ],
  scheduled: [
    { to: 'entry_open', label: 'Open mark entry', requiresReadiness: 'close' },
    { to: 'draft', label: 'Revert to draft' },
    { to: 'cancelled', label: 'Cancel exam', requiresReason: true },
  ],
  entry_open: [
    { to: 'entry_closed', label: 'Close mark entry' },
    { to: 'cancelled', label: 'Cancel exam', requiresReason: true },
  ],
  entry_closed: [
    { to: 'review_in_progress', label: 'Begin review' },
    { to: 'entry_open', label: 'Reopen entry' },
    { to: 'cancelled', label: 'Cancel exam', requiresReason: true },
  ],
  review_in_progress: [
    { to: 'published', label: 'Publish exam', requiresReadiness: 'open', permission: 'assessment.exam.publish' },
    { to: 'entry_closed', label: 'Back to entry closed' },
    { to: 'entry_open', label: 'Reopen entry' },
    { to: 'cancelled', label: 'Cancel exam', requiresReason: true },
  ],
  published: [
    { to: 'entry_open', label: 'Reopen window', requiresReason: true, permission: 'assessment.exam.reopen_window' },
  ],
  cancelled: [
    { to: 'draft', label: 'Reactivate as draft' },
  ],
};