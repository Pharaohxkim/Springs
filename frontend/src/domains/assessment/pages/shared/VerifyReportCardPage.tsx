import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SealCheck, WarningCircle, MagnifyingGlass } from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, RuledRule,
} from '@/foundation/design';
import { PageWrapper } from '@/domains/_shared/ui';
import { useVerifyReportCard } from '../../hooks';
import { EXAM_TYPE_LABELS } from '../../constants';

export default function VerifyReportCardPage() {
  const { code } = useParams<{ code?: string }>();
  const [input, setInput] = useState(code ?? '');
  const [submittedCode, setSubmittedCode] = useState<string | undefined>(code);
  const verify = useVerifyReportCard(submittedCode);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim().length < 4) return;
    setSubmittedCode(input.trim().toUpperCase());
  };

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="Verify a report card"
        subtitle="Enter a verification code from a report card to confirm its authenticity."
      />

      <form onSubmit={submit} className="flex items-center gap-2 mb-6">
        <div className="relative flex-1">
          <MagnifyingGlass
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="e.g. AB3X7K"
            maxLength={6}
            className="h-11 w-full rounded-md border border-line-input bg-paper-raised pl-10 pr-3 text-small text-ink font-mono tracking-widest uppercase"
          />
        </div>
        <Button type="submit" variant="primary" size="md" disabled={input.trim().length < 4}>
          Verify
        </Button>
      </form>

      {!submittedCode ? (
        <div className="rounded-md bg-paper-sunk/50 border border-line p-4 text-small text-ink-muted">
          Verification codes are printed on every report card. The code uniquely identifies a
          published result and confirms the exam version.
        </div>
      ) : verify.isLoading ? (
        <Skeleton className="h-64 w-full rounded-md" />
      ) : !verify.data || !verify.data.valid ? (
        <div className="rounded-md bg-state-danger/5 border border-state-danger/30 p-4 text-small">
          <div className="flex items-start gap-2">
            <WarningCircle size={16} weight="fill" className="text-state-danger shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-ink">Verification failed</div>
              <p className="text-caption text-ink-muted mt-1">
                {verify.data?.message ?? 'Code not recognized.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-md bg-state-ok/5 border border-state-ok/30 p-4">
            <div className="flex items-center gap-2 mb-3">
              <SealCheck size={20} weight="fill" className="text-state-ok" />
              <span className="text-h4 font-display text-ink">Verified</span>
            </div>
            <dl className="grid grid-cols-2 gap-y-2 gap-x-4 text-small">
              <div>
                <dt className="text-caption text-ink-muted">Student</dt>
                <dd className="text-ink">{verify.data.student_name}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Admission</dt>
                <dd className="text-ink font-mono">{verify.data.admission_number}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Grade</dt>
                <dd className="text-ink">{verify.data.grade_name}</dd>
              </div>
              <div>
                <dt className="text-caption text-ink-muted">Stream</dt>
                <dd className="text-ink">{verify.data.stream_name}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-caption text-ink-muted">Exam</dt>
                <dd className="text-ink">
                  {verify.data.exam_name}{' '}
                  {verify.data.exam_type ? (
                    <StampBadge tone="neutral">
                      {EXAM_TYPE_LABELS[verify.data.exam_type] ?? verify.data.exam_type}
                    </StampBadge>
                  ) : null}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-caption text-ink-muted">Published</dt>
                <dd className="text-ink">
                  {verify.data.published_at && new Date(verify.data.published_at).toLocaleDateString('en-GB')}
                  {' · '}v{verify.data.version_number}
                </dd>
              </div>
            </dl>
          </div>

          {verify.data.summary ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-paper-raised border border-line rounded-md p-3">
                <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
                  Mean Grade
                </div>
                <div className="text-h3 font-display tabular-nums text-ink">
                  {verify.data.summary.mean_grade ?? '—'}
                </div>
              </div>
              <div className="bg-paper-raised border border-line rounded-md p-3">
                <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
                  Total Marks
                </div>
                <div className="text-h3 font-display tabular-nums text-ink">
                  {verify.data.summary.total_marks ?? '—'}
                </div>
              </div>
              <div className="bg-paper-raised border border-line rounded-md p-3 col-span-2">
                <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-1">
                  Stream Position
                </div>
                <div className="text-h3 font-display tabular-nums text-ink">
                  {verify.data.summary.stream_position ?? '—'}/{verify.data.summary.stream_size ?? '—'}
                </div>
              </div>
            </div>
          ) : null}

          <p className="text-caption text-ink-muted">
            This verifies that the report card was generated from a published exam version.
            Any tampering with the printed marks invalidates this verification.
          </p>
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        <Link to="/" className="underline">Return home</Link>.
      </p>
    </PageWrapper>
  );
}