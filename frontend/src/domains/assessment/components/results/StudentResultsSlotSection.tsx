import { Link } from 'react-router-dom';
import { FileText, ArrowRight } from '@phosphor-icons/react';
import { Skeleton, StampBadge } from '@/foundation/design';
import type { SlotContext } from '@/foundation/slots';
import { useStudentExams } from '../../hooks';
import { ReportCardDownloadButton } from './ReportCardDownloadButton';
import { EXAM_TYPE_LABELS } from '../../constants';

export function StudentResultsSlotSection({ entityId }: SlotContext) {
  const exams = useStudentExams(entityId);

  if (exams.isLoading) {
    return (
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </section>
    );
  }

  if ((exams.data ?? []).length === 0) return null;

  return (
    <section className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <FileText size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h4 font-display text-ink">
            Report cards
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
              ({exams.data!.length})
            </span>
          </h2>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {exams.data!.slice(0, 5).map((e) => (
          <li
            key={e.exam_id}
            className="flex items-center gap-3 rounded-md border border-line bg-paper p-3"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-small font-medium text-ink truncate">{e.exam_name}</span>
                <StampBadge tone="neutral">
                  {EXAM_TYPE_LABELS[e.exam_type] ?? e.exam_type}
                </StampBadge>
              </div>
              <div className="text-caption text-ink-muted mt-0.5">
                {e.year_name} · {e.term_name} ·{' '}
                {new Date(e.published_at).toLocaleDateString('en-GB')}
                {e.summary?.mean_grade ? ` · ${e.summary.mean_grade}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <ReportCardDownloadButton instanceId={e.report_card_instance_id} size="sm" variant="ghost" />
              <Link
                to={`/assessment/results/view/${entityId}/${e.exam_id}`}
                className="text-caption text-petrol hover:underline inline-flex items-center gap-0.5"
              >
                View
                <ArrowRight size={10} weight="bold" />
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {exams.data!.length > 5 ? (
        <p className="text-caption text-ink-muted mt-2">
          +{exams.data!.length - 5} more report card{exams.data!.length - 5 === 1 ? '' : 's'}
        </p>
      ) : null}
    </section>
  );
}