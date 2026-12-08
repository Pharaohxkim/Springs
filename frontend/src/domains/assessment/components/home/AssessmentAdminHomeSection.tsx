import { Link } from 'react-router-dom';
import {
  ArrowRight, ClipboardText, UsersThree, CheckCircle, WarningCircle, ChartBar,
} from '@phosphor-icons/react';
import { StampBadge, Skeleton } from '@/foundation/design';
import { useCurrentExam, useExams } from '../../hooks';
import { ExamStatusBadge, ExamTypeBadge } from '../ExamBadges';

export function AssessmentAdminHomeSection() {
  const current = useCurrentExam();
  const recent = useExams({ limit: 4 });

  const items = recent.data?.items ?? [];
  const publishedCount = items.filter((e) => e.status === 'published').length;

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-h3 font-display text-ink">Assessment</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {recent.isLoading
              ? 'Loading…'
              : `${recent.data?.total ?? 0} exams · ${publishedCount} published recently`}
          </p>
        </div>
        <Link
          to="/assessment"
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Open assessment
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      {current.isLoading ? (
        <Skeleton className="h-20 w-full rounded-md" />
      ) : current.data ? (
        <Link
          to={`/assessment/exams/${current.data.id}`}
          className="block rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast press mb-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Current exam
              </div>
              <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                <span className="text-small font-medium text-ink truncate">
                  {current.data.name}
                </span>
                <ExamTypeBadge type={current.data.exam_type} />
                <ExamStatusBadge status={current.data.status} />
              </div>
            </div>
            <ArrowRight size={14} className="text-ink-muted shrink-0" />
          </div>
        </Link>
      ) : (
        <div className="rounded-md border border-line bg-paper-sunk/40 p-3 text-caption text-ink-muted mb-4">
          No active exam in the current term.
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/assessment/exams"
          className="rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast press"
        >
          <ClipboardText size={16} className="text-petrol mb-1" />
          <div className="text-small font-medium text-ink">Exams</div>
          <div className="text-caption text-ink-muted">
            {recent.data?.total ?? 0} total
          </div>
        </Link>
        <Link
          to="/assessment/grade-scales"
          className="rounded-md border border-line bg-paper p-3 hover:bg-paper-sunk transition-colors duration-fast press"
        >
          <ChartBar size={16} className="text-brass-ink mb-1" />
          <div className="text-small font-medium text-ink">Grade scales</div>
          <div className="text-caption text-ink-muted">Configuration</div>
        </Link>
      </div>
    </div>
  );
}