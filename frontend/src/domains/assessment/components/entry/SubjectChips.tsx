import { useNavigate } from 'react-router-dom';
import { CheckCircle, WarningCircle, Clock } from '@phosphor-icons/react';
import { cn } from '@/foundation/design';
import type { EntryDashboardItem } from '../../types';
import { StampBadge } from '@/foundation/design';

export interface SubjectChipsProps {
  entries: EntryDashboardItem[];
  currentSubjectId: string;
  examId: string;
  streamId: string;
}

function statusIcon(status: string) {
  switch (status) {
    case 'pending': return <Clock size={11} weight="bold" className="text-ink-muted" />;
    case 'in_progress': return <Clock size={11} weight="bold" className="text-state-info" />;
    case 'returned': return <WarningCircle size={11} weight="fill" className="text-state-warn" />;
    case 'submitted': return <CheckCircle size={11} weight="bold" className="text-state-info" />;
    case 'reviewed': return <CheckCircle size={11} weight="fill" className="text-state-ok" />;
    case 'published': return <CheckCircle size={11} weight="fill" className="text-state-ok" />;
    default: return null;
  }
}

export function SubjectChips({ entries, currentSubjectId, examId, streamId }: SubjectChipsProps) {
  const nav = useNavigate();
  const siblings = entries
    .filter((e) => e.stream_id === streamId && e.exam_id === examId)
    .sort((a, b) => a.subject_name.localeCompare(b.subject_name));

  if (siblings.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {siblings.map((s) => {
        const active = s.subject_id === currentSubjectId;
        return (
          <button
            key={s.subject_id}
            type="button"
            onClick={() => {
              if (!active) {
                nav(`/assessment/entry/${examId}/${streamId}/${s.subject_id}`);
              }
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-caption transition-colors duration-fast press whitespace-nowrap',
              active
                ? 'border-petrol bg-petrol/10 text-ink font-medium'
                : 'border-line text-ink-muted hover:text-ink hover:border-line-strong',
            )}
          >
            <span
              className="inline-block h-2 w-2 rounded-sm shrink-0"
              style={{ backgroundColor: s.subject_color }}
              aria-hidden
            />
            <span>{s.subject_code}</span>
            {statusIcon(s.status)}
          </button>
        );
      })}
    </div>
  );
}