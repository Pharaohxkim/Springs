import { CalendarBlank, LockKey, LockOpen, WarningCircle, CheckCircle, ArrowClockwise } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import type { EntryData } from '../../types';

function fmt(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function WindowBanner({ data }: { data: EntryData }) {
  if (data.entry_status === 'returned') return null; // handled by ReturnReasonBanner
  if (data.can_edit) return null;

  let icon = LockKey;
  let tone = 'bg-paper-sunk/60 border-line text-ink-muted';
  let title = '';
  let body = '';

  if (data.entry_status === 'submitted') {
    icon = CheckCircle;
    tone = 'bg-state-info/5 border-state-info/30 text-state-info';
    title = 'Submitted — awaiting review';
    body = data.submitted_at
      ? `Submitted on ${fmt(data.submitted_at)}.`
      : 'Marks are locked.';
  } else if (data.entry_status === 'reviewed' || data.entry_status === 'published') {
    icon = LockKey;
    tone = 'bg-state-ok/5 border-state-ok/30 text-state-ok';
    title =
      data.entry_status === 'published' ? 'Published — read-only' : 'Reviewed — read-only';
    body = data.reviewed_at ? `Reviewed on ${fmt(data.reviewed_at)}.` : '';
  } else if (data.exam.status === 'published') {
    icon = CheckCircle;
    tone = 'bg-state-ok/5 border-state-ok/30 text-state-ok';
    title = 'Exam published — read-only';
    body = 'Changes require reopening the exam window.';
  } else if (data.exam.status === 'cancelled') {
    icon = WarningCircle;
    tone = 'bg-state-danger/5 border-state-danger/30 text-state-danger';
    title = 'Exam cancelled';
    body = 'No edits allowed.';
  } else if (data.exam.status === 'draft' || data.exam.status === 'scheduled') {
    icon = CalendarBlank;
    title = 'Entry not open yet';
    body = data.exam.entry_open_at
      ? `Opens ${fmt(data.exam.entry_open_at)}`
      : 'Entry dates not yet scheduled.';
  } else if (data.exam.status === 'entry_closed') {
    icon = LockKey;
    title = 'Entry window closed';
    body = data.exam.entry_close_at
      ? `Closed ${fmt(data.exam.entry_close_at)}.`
      : 'Awaiting the next review phase.';
  } else if (data.exam.status === 'review_in_progress') {
    icon = LockKey;
    title = 'Awaiting review';
    body = 'Marks are locked while the reviewer works.';
  } else {
    icon = ArrowClockwise;
    title = 'Read-only';
    body = '';
  }

  const Icon = icon;

  return (
    <div className={cn('rounded-md border p-3 flex items-start gap-2 text-small', tone)}>
      <Icon size={16} weight="bold" className="shrink-0 mt-0.5" />
      <div>
        <div className="font-medium">{title}</div>
        {body ? <div className="text-caption mt-0.5 opacity-80">{body}</div> : null}
      </div>
    </div>
  );
}