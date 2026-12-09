import { Link } from 'react-router-dom';
import { ArrowRight, FileText } from '@phosphor-icons/react';
import { StampBadge, Skeleton } from '@/foundation/design';
import { useMyStudentId, useStudentExams } from '../../hooks';
import { EXAM_TYPE_LABELS } from '../../constants';

export function StudentResultsHomeSection() {
  const studentId = useMyStudentId();
  const exams = useStudentExams(studentId.data ?? undefined);

  if (studentId.isLoading || exams.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!studentId.data) return null;
  if ((exams.data ?? []).length === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center gap-2 mb-2">
          <FileText size={16} weight="bold" className="text-ink-muted" />
          <h2 className="text-h3 font-display text-ink">My results</h2>
        </div>
        <p className="text-small text-ink-muted">
          Your results will appear here when your school publishes them.
        </p>
      </div>
    );
  }

  const latest = exams.data![0];

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-h3 font-display text-ink">My results</h2>
          <p className="text-caption text-ink-muted mt-0.5">
            {exams.data!.length} published exam{exams.data!.length === 1 ? '' : 's'}
          </p>
        </div>
        <Link
          to={`/assessment/results/view/${studentId.data}/${latest.exam_id}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Latest
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      {latest.summary ? (
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-caption text-ink-muted">Mean Grade</div>
            <div className="text-h3 font-display tabular-nums text-ink">
              {latest.summary.mean_grade ?? '—'}
            </div>
          </div>
          <div>
            <div className="text-caption text-ink-muted">Total Marks</div>
            <div className="text-h3 font-display tabular-nums text-ink">
              {latest.summary.total_marks ?? '—'}
            </div>
          </div>
          <div>
            <div className="text-caption text-ink-muted">Position</div>
            <div className="text-h3 font-display tabular-nums text-ink">
              {latest.summary.stream_position ?? '—'}/{latest.summary.stream_size ?? '—'}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex items-center gap-2 text-caption text-ink-muted">
        <StampBadge tone="neutral">
          {EXAM_TYPE_LABELS[latest.exam_type] ?? latest.exam_type}
        </StampBadge>
        <span className="truncate">{latest.exam_name}</span>
      </div>

      <div className="mt-3">
        <Link
          to="/assessment/results"
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          View all results
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>
    </div>
  );
}