import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { Skeleton, cn } from '@/foundation/design';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useCurrentTermId, useStudentSummary } from '../../hooks';

function useMyStudentId() {
  return useQuery<string | null>({
    queryKey: ['attendance', 'my-student-id'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('assessment_get_my_student_id');
      if (error) return null;
      return (data as string | null) ?? null;
    },
    staleTime: Infinity,
  });
}

export function StudentAttendanceHomeSection() {
  const studentId = useMyStudentId();
  const termId = useCurrentTermId();
  const summary = useStudentSummary(studentId.data ?? undefined, termId.data ?? undefined);

  if (studentId.isLoading || termId.isLoading || summary.isLoading) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!studentId.data) return null;
  if (!summary.data || summary.data.total_days === 0) {
    return (
      <div className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h3 font-display text-ink mb-2">My attendance</h2>
        <p className="text-small text-ink-muted">
          No attendance recorded yet for this term.
        </p>
      </div>
    );
  }

  const s = summary.data;
  const pct = s.percentage ?? 0;
  const pctTone =
    pct >= 90 ? 'text-state-ok' :
    pct >= 75 ? 'text-ink' :
    pct >= 60 ? 'text-state-warn' :
    'text-state-danger';

  return (
    <div className="bg-paper-raised border border-line rounded-md p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-h3 font-display text-ink">My attendance</h2>
        <Link
          to={`/attendance/students/${studentId.data}`}
          className="text-caption text-petrol hover:underline inline-flex items-center gap-1"
        >
          Details
          <ArrowRight size={11} weight="bold" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="text-caption text-ink-muted">Percentage</div>
          <div className={cn('text-h2 font-display tabular-nums', pctTone)}>{pct.toFixed(1)}%</div>
        </div>
        <div>
          <div className="text-caption text-ink-muted">Days</div>
          <div className="text-h2 font-display tabular-nums text-ink">{s.total_days}</div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3 text-caption text-ink-muted">
        <span className="text-state-ok">{s.present_days} present</span>
        <span className="text-state-danger">{s.absent_days} absent</span>
        <span className="text-state-warn">{s.late_days} late</span>
      </div>
    </div>
  );
}