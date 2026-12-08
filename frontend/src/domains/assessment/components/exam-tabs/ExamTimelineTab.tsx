import { useState } from 'react';
import { CalendarBlank, ArrowRight, ArrowClockwise } from '@phosphor-icons/react';
import { Button, Skeleton, useToast, cn } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { useExam, useUpdateExam } from '../../hooks';
import { StateTransitionDrawer } from '../../components/StateTransitionDrawer';
import { EXAM_STATUS_LABELS, STATE_TRANSITIONS } from '../../constants';
import type { ExamDetail } from '../../types';

export function ExamTimelineTab({
  examId,
  exam,
  onRefetch,
}: {
  examId: string;
  exam: ExamDetail;
  onRefetch: () => void;
}) {
  const update = useUpdateExam();
  const toast = useToast();
  const [drawer, setDrawer] = useState<{ to: string; label: string; requiresReason?: boolean; requiresReadiness?: 'close' | 'open' } | null>(null);

  const transitions = STATE_TRANSITIONS[exam.status] ?? [];

  const updateField = (field: string, value: string | null) => {
    update.mutate(
      { id: examId, patch: { [field]: value } },
      {
        onSuccess: () => {
          toast.success('Saved');
          onRefetch();
        },
        onError: (err) => toast.error('Save failed', err.message),
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h4 font-display text-ink mb-4">Entry & review windows</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DateField
            label="Entry opens"
            value={exam.entry_open_at}
            onChange={(v) => updateField('entry_open_at', v)}
            disabled={!['draft','scheduled'].includes(exam.status)}
          />
          <DateField
            label="Entry closes"
            value={exam.entry_close_at}
            onChange={(v) => updateField('entry_close_at', v)}
            disabled={!['draft','scheduled','entry_open'].includes(exam.status)}
          />
          <DateField
            label="Review opens"
            value={exam.review_open_at}
            onChange={(v) => updateField('review_open_at', v)}
            disabled={['published','cancelled'].includes(exam.status)}
          />
          <DateField
            label="Review closes"
            value={exam.review_close_at}
            onChange={(v) => updateField('review_close_at', v)}
            disabled={['published','cancelled'].includes(exam.status)}
          />
        </div>
        <p className="text-caption text-ink-muted mt-3">
          Dates are suggestions used to auto-trigger transitions. Manual override is available below.
        </p>
      </section>

      <section className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h4 font-display text-ink mb-2">State</h2>
        <p className="text-small text-ink mb-4">
          Current: <strong className="font-medium">{EXAM_STATUS_LABELS[exam.status] ?? exam.status}</strong>
        </p>

        {transitions.length === 0 ? (
          <p className="text-caption text-ink-muted">No transitions available from this state.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {transitions.map((t) => (
              <Can
                key={t.to}
                permission={(t.permission ?? 'assessment.exam.schedule') as never}
              >
                <Button
                  variant={t.to === 'published' ? 'primary' : t.to === 'cancelled' ? 'destructive-ghost' : 'secondary'}
                  size="md"
                  onClick={() =>
                    setDrawer({
                      to: t.to,
                      label: t.label,
                      requiresReason: t.requiresReason,
                      requiresReadiness: t.requiresReadiness,
                    })
                  }
                >
                  {t.label}
                  {t.to === 'entry_open' && exam.status === 'published' ? (
                    <ArrowClockwise size={14} weight="bold" />
                  ) : (
                    <ArrowRight size={14} weight="bold" />
                  )}
                </Button>
              </Can>
            ))}
          </div>
        )}
      </section>

      {drawer ? (
        <StateTransitionDrawer
          open
          onClose={() => setDrawer(null)}
          examId={examId}
          examName={exam.name}
          toStatus={drawer.to}
          label={drawer.label}
          requiresReason={drawer.requiresReason}
          requiresReadiness={drawer.requiresReadiness}
          onDone={onRefetch}
        />
      ) : null}
    </div>
  );
}

function DateField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  disabled?: boolean;
}) {
  const localIso = value
    ? new Date(value).toISOString().slice(0, 16) // yyyy-mm-ddThh:mm
    : '';

  return (
    <div>
      <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <CalendarBlank size={14} className="text-ink-muted shrink-0" />
        <input
          type="datetime-local"
          value={localIso}
          onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)}
          disabled={disabled}
          className={cn(
            'h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small tabular-nums text-ink',
            disabled && 'opacity-60 cursor-not-allowed',
          )}
        />
      </div>
    </div>
  );
}