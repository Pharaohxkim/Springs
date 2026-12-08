import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, ChartBar, ClipboardText, ShieldCheck, WarningCircle,
} from '@phosphor-icons/react';
import { PageHeader, StampBadge, Skeleton, RuledRule } from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useExams, useCurrentExam, useGradeScales } from '../hooks';
import { ExamStatusBadge, ExamTypeBadge } from '../components/ExamBadges';

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB');
}

export default function AssessmentHomePage() {
  const current = useCurrentExam();
  const recent = useExams({ limit: 8 });
  const scales = useGradeScales();

  const items = recent.data?.items ?? [];

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Assessment"
        subtitle="Exams, mark entry, reviews, publishing, and report cards."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Assessment' }]}
        actions={
          <>
            <Link to="/assessment/exams">
              <Buttonish>Exams</Buttonish>
            </Link>
            <Link to="/assessment/grade-scales">
              <Buttonish>Grade scales</Buttonish>
            </Link>
          </>
        }
      />

      {current.isLoading ? (
        <Skeleton className="h-24 w-full rounded-md mb-6" />
      ) : current.data ? (
        <Link
          to={`/assessment/exams/${current.data.id}`}
          className="block bg-paper-raised border border-line rounded-md p-5 mb-6 hover:bg-paper-sunk transition-colors duration-fast"
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                Current exam
              </div>
              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <span className="text-h3 font-display text-ink">{current.data.name}</span>
                <ExamTypeBadge type={current.data.exam_type} />
                <ExamStatusBadge status={current.data.status} />
              </div>
              {current.data.entry_open_at ? (
                <div className="text-caption text-ink-muted mt-1">
                  Entry opens {new Date(current.data.entry_open_at).toLocaleString()}
                  {current.data.entry_close_at
                    ? ` · closes ${new Date(current.data.entry_close_at).toLocaleString()}`
                    : ''}
                </div>
              ) : null}
            </div>
            <ArrowRight size={20} className="text-ink-muted" />
          </div>
        </Link>
      ) : (
        <div className="rounded-md border border-line bg-paper-sunk/50 p-4 mb-6 text-small text-ink-muted">
          No active exam for the current term.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        <QuickAction
          to="/assessment/exams"
          icon={ClipboardText}
          label="Exams"
          description={`${recent.data?.total ?? 0} total`}
        />
        <QuickAction
          to="/assessment/grade-scales"
          icon={ChartBar}
          label="Grade scales"
          description={`${scales.data?.length ?? 0} configured`}
        />
        <QuickAction
          to="/assessment/exams"
          icon={ShieldCheck}
          label="Publishing"
          description="Awaiting 4.2"
        />
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-h4 font-display text-ink">Recent exams</h2>
          <Link to="/assessment/exams" className="text-caption text-petrol hover:underline">
            View all
          </Link>
        </div>
        {recent.isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-line p-6 text-center text-small text-ink-muted">
            No exams yet. Exams are auto-seeded when terms are created.
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((e) => (
              <li key={e.id}>
                <Link
                  to={`/assessment/exams/${e.id}`}
                  className="flex items-center gap-3 rounded-md border border-line bg-paper-raised p-3 hover:bg-paper-sunk transition-colors duration-fast"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-small font-medium text-ink truncate">{e.name}</span>
                      <ExamTypeBadge type={e.exam_type} />
                      <ExamStatusBadge status={e.status} />
                    </div>
                    <div className="text-caption text-ink-muted mt-0.5">
                      {e.year_name} · {e.term_name} · {e.streams_count} streams
                      {e.current_version_id ? ` · v${e.versions_count}` : ''}
                    </div>
                  </div>
                  <ArrowRight size={14} className="text-ink-muted shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Part 4.1 · Foundation. Mark entry, review, and publishing arrive in 4.2–4.4.
      </p>
    </PageWrapper>
  );
}

function Buttonish({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-1.5 text-small text-ink hover:bg-paper-sunk transition-colors duration-fast">
      {children}
    </span>
  );
}

function QuickAction({
  to, icon: Icon, label, description,
}: {
  to: string;
  icon: React.ComponentType<{ size?: number; className?: string; weight?: 'bold' | 'fill' | 'duotone' }>;
  label: string;
  description: string;
}) {
  return (
    <Link
      to={to}
      className="bg-paper-raised border border-line rounded-md p-4 hover:bg-paper-sunk transition-colors duration-fast press flex items-start gap-3"
    >
      <Icon size={20} className="text-petrol shrink-0 mt-0.5" />
      <div className="min-w-0">
        <div className="text-small font-medium text-ink">{label}</div>
        <div className="text-caption text-ink-muted mt-0.5">{description}</div>
      </div>
    </Link>
  );
}