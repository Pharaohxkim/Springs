import { Link, useParams } from 'react-router-dom';
import { ArrowRight, FileText } from '@phosphor-icons/react';
import {
  PageHeader, StampBadge, Skeleton, EmptyState, RuledRule,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useMyStudentId, useStudentExams } from '../../hooks';
import { EXAM_TYPE_LABELS } from '../../constants';

export default function StudentResultsListPage() {
  const { studentId: paramStudentId } = useParams<{ studentId?: string }>();
  const myStudentId = useMyStudentId();
  const studentId = paramStudentId ?? myStudentId.data ?? undefined;
  const exams = useStudentExams(studentId);

  return (
    <PageWrapper>
      <PageHeader
        title="Results"
        subtitle="Published exam results"
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Results', to: '/assessment/results' },
        ]}
      />

      {myStudentId.isLoading || exams.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-md" />)}
        </div>
      ) : !studentId ? (
        <EmptyState
          title="No student record linked"
          description="Contact your school office to link your login to a student record."
        />
      ) : (exams.data ?? []).length === 0 ? (
        <EmptyState
          title="No published results yet"
          description="Results will appear here once they are published."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {(exams.data ?? []).map((e) => (
            <Link
              key={e.exam_id}
              to={`/assessment/results/view/${studentId}/${e.exam_id}`}
              className="flex items-center gap-3 rounded-md border border-line bg-paper-raised p-4 hover:bg-paper-sunk transition-colors duration-fast"
            >
              <FileText size={20} className="text-petrol shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-small font-medium text-ink truncate">{e.exam_name}</span>
                  <StampBadge tone="neutral">
                    {EXAM_TYPE_LABELS[e.exam_type] ?? e.exam_type}
                  </StampBadge>
                </div>
                <div className="text-caption text-ink-muted mt-0.5">
                  {e.year_name} · {e.term_name} · Published{' '}
                  {new Date(e.published_at).toLocaleDateString('en-GB')}
                </div>
                {e.summary ? (
                  <div className="text-caption text-ink mt-1 flex items-center gap-3 flex-wrap">
                    <span>Mean: <strong>{e.summary.mean_grade ?? '—'}</strong></span>
                    <span>Total: <strong>{e.summary.total_marks ?? '—'}</strong></span>
                    <span>
                      Position: <strong>
                        {e.summary.stream_position ?? '—'}/{e.summary.stream_size ?? '—'}
                      </strong>
                    </span>
                  </div>
                ) : null}
              </div>
              <ArrowRight size={14} className="text-ink-muted shrink-0" weight="bold" />
            </Link>
          ))}
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Only published results appear here.
      </p>
    </PageWrapper>
  );
}