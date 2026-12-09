import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Trophy, TrendUp, TrendDown, SealCheck,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, Separator, RuledRule,
  cn,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useStudentExamResults } from '../../hooks';
import { ReportCardDownloadButton } from '../../components/results/ReportCardDownloadButton';
import { EXAM_TYPE_LABELS } from '../../constants';

export default function StudentExamResultPage() {
  const { studentId, examId } = useParams<{ studentId: string; examId: string }>();
  const nav = useNavigate();
  const { data, isLoading, error } = useStudentExamResults(studentId, examId);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-4" />
        <Skeleton className="h-64 w-full rounded-md" />
      </PageWrapper>
    );
  }
  if (error || !data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Results not available"
          description={error?.message ?? 'This report card is not accessible.'}
          action={<Button variant="secondary" onClick={() => nav(-1)}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const distribution = Object.entries(data.grade_distribution ?? {})
    .sort(([, a], [, b]) => (b as number) - (a as number));

  return (
    <PageWrapper>
      <PageHeader
        title={data.student.full_name}
        subtitle={`${data.exam.name} · ${data.stream.grade_name} · ${data.stream.stream_name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Results', to: '/assessment/results' },
          { label: data.exam.name },
        ]}
        actions={
          <>
            <Button variant="ghost" size="md" onClick={() => nav(-1)}>
              <ArrowLeft size={14} weight="bold" />
              Back
            </Button>
            <ReportCardDownloadButton instanceId={data.report_card.id} variant="primary" />
          </>
        }
      />

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <StampBadge tone="neutral">{EXAM_TYPE_LABELS[data.exam.exam_type]}</StampBadge>
        <span className="text-caption text-ink-muted">
          Published {new Date(data.exam.published_at).toLocaleDateString('en-GB')} · v{data.exam.version_number}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <SummaryStat label="Mean Grade" value={data.student.mean_grade ?? '—'} icon={Trophy} tone="success" />
        <SummaryStat label="Total Marks" value={data.student.total_marks ?? '—'} />
        <SummaryStat label="Total Points" value={data.student.total_points ?? '—'} />
        <SummaryStat
          label="Stream Position"
          value={`${data.student.stream_position ?? '—'}/${data.student.stream_size ?? '—'}`}
        />
        <SummaryStat
          label="Overall Position"
          value={`${data.student.grade_position ?? '—'}/${data.student.grade_size ?? '—'}`}
        />
      </div>

      <div className="bg-paper-raised border border-line rounded-md overflow-hidden mb-6">
        <table className="w-full text-small">
          <thead className="bg-paper-sunk">
            <tr>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left">Subject</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-20">Marks</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">Grade</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-16">Rank</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right w-20">Dev</th>
              <th className="px-3 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-left hidden md:table-cell">Teacher</th>
            </tr>
          </thead>
          <tbody>
            {data.student.subjects.map((s) => (
              <tr key={s.subject_id} className={cn('border-t border-line', s.is_absent && 'bg-paper-sunk/30')}>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-ink">{s.name}</span>
                    {s.is_absent ? <StampBadge tone="danger">absent</StampBadge> : null}
                  </div>
                  {s.comment ? (
                    <div className="text-caption text-ink-muted italic mt-0.5">"{s.comment}"</div>
                  ) : null}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-ink">{s.is_absent ? '—' : s.total_marks ?? '—'}</td>
                <td className="px-3 py-2 text-right font-medium text-ink">{s.grade ?? '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums text-ink-muted text-caption">
                  {s.rank ?? '—'}
                </td>
                <td className={cn(
                  'px-3 py-2 text-right tabular-nums text-caption',
                  s.deviation != null && s.deviation > 0 ? 'text-state-ok'
                  : s.deviation != null && s.deviation < 0 ? 'text-state-danger'
                  : 'text-ink-muted',
                )}>
                  {s.deviation != null && s.deviation !== 0 ? (
                    <span className="inline-flex items-center gap-0.5">
                      {s.deviation > 0 ? <TrendUp size={10} weight="bold" /> : <TrendDown size={10} weight="bold" />}
                      {s.deviation > 0 ? `+${s.deviation}` : s.deviation}
                    </span>
                  ) : '—'}
                </td>
                <td className="px-3 py-2 text-caption text-ink-muted hidden md:table-cell">
                  {s.teacher_name ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <section className="bg-paper-raised border border-line rounded-md p-4">
          <h3 className="text-h4 font-display text-ink mb-3">Class distribution</h3>
          {distribution.length === 0 ? (
            <p className="text-small text-ink-muted">No distribution data.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {distribution.map(([grade, count]) => (
                <span key={grade} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-paper-sunk/50 px-2 py-1 text-caption">
                  <span className="font-medium text-ink">{grade}</span>
                  <span className="text-ink-muted tabular-nums">{count as number}</span>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="bg-paper-raised border border-line rounded-md p-4">
          <h3 className="text-h4 font-display text-ink mb-3">Remarks</h3>
          <div className="flex flex-col gap-3 text-small">
            {data.student.class_teacher_comment ? (
              <div>
                <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
                  Class teacher
                </div>
                <p className="text-ink italic">"{data.student.class_teacher_comment}"</p>
              </div>
            ) : null}
            {data.student.principal_comment ? (
              <div>
                <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
                  Principal
                </div>
                <p className="text-ink italic">"{data.student.principal_comment}"</p>
              </div>
            ) : null}
            {!data.student.class_teacher_comment && !data.student.principal_comment ? (
              <p className="text-small text-ink-muted">No remarks recorded.</p>
            ) : null}
          </div>
        </section>
      </div>

      <Separator />

      <div className="bg-paper-raised border border-line rounded-md p-4 mt-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <SealCheck size={16} className="text-state-ok" />
            <span className="text-small font-medium text-ink">Verification code</span>
          </div>
          <div className="text-caption text-ink-muted font-mono mt-1">
            {data.report_card.verification_code}
          </div>
          <div className="text-caption text-ink-muted mt-0.5">
            Share this code to verify via{' '}
            <Link
              to={`/r/${data.report_card.verification_code}`}
              target="_blank"
              className="underline"
            >
              the verification page
            </Link>
            .
          </div>
        </div>
        <ReportCardDownloadButton instanceId={data.report_card.id} variant="secondary" />
      </div>

      <RuledRule className="mt-6" />
      <p className="text-caption text-ink-muted mt-4">
        Results reflect the published version. Contact your school for corrections.
      </p>
    </PageWrapper>
  );
}

function SummaryStat({
  label, value, icon: Icon, tone = 'neutral',
}: {
  label: string;
  value: string | number;
  icon?: React.ComponentType<{ size?: number; weight?: 'bold' | 'fill'; className?: string }>;
  tone?: 'neutral' | 'success';
}) {
  return (
    <div className="bg-paper-raised border border-line rounded-md p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
          {label}
        </span>
        {Icon ? (
          <Icon
            size={14}
            className={tone === 'success' ? 'text-state-ok' : 'text-ink-muted'}
            weight="fill"
          />
        ) : null}
      </div>
      <div className={cn(
        'text-h3 font-display tabular-nums',
        tone === 'success' ? 'text-state-ok' : 'text-ink',
      )}>
        {value}
      </div>
    </div>
  );
}