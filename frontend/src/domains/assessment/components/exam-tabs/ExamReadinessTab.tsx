import { Button, Skeleton, Separator } from '@/foundation/design';
import { useExamReadiness } from '../../hooks';
import { ReadinessCheckList } from '../../components/ReadinessCheckList';
import type { ExamDetail } from '../../types';

export function ExamReadinessTab({
  examId,
  exam,
}: {
  examId: string;
  exam: ExamDetail;
}) {
  const close = useExamReadiness(examId, 'close');
  const open = useExamReadiness(examId, 'open');

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-h4 font-display text-ink">Close-phase checks</h2>
            <p className="text-caption text-ink-muted mt-0.5">
              Must pass before the exam can enter <strong className="text-ink">entry_open</strong>.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void close.refetch()}>
            Re-run
          </Button>
        </div>
        {close.isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
          </div>
        ) : close.data ? (
          <ReadinessCheckList checks={close.data.checks} />
        ) : null}
      </section>

      <Separator />

      <section className="bg-paper-raised border border-line rounded-md p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-h4 font-display text-ink">Open-phase checks</h2>
            <p className="text-caption text-ink-muted mt-0.5">
              Must pass before the exam can be <strong className="text-ink">published</strong>.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void open.refetch()}>
            Re-run
          </Button>
        </div>
        {open.isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
          </div>
        ) : open.data ? (
          <ReadinessCheckList checks={open.data.checks} />
        ) : null}
      </section>
    </div>
  );
}