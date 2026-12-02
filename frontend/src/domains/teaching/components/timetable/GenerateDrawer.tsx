import { useEffect, useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { Button, Separator, useToast, cn } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useGenerateDraft } from '../../hooks';
import { recommendedStrategy } from '../../constants';
import type { GenerateDraftResult } from '../../types';

export interface GenerateDrawerProps {
  open: boolean;
  onClose: () => void;
  streamId: string;
  gradeSequence: number;
  hasDraft: boolean;
  onGenerated?: (result: GenerateDraftResult) => void;
}

export function GenerateDrawer({
  open,
  onClose,
  streamId,
  gradeSequence,
  hasDraft,
  onGenerated,
}: GenerateDrawerProps) {
  const toast = useToast();
  const generate = useGenerateDraft();
  const recommended = recommendedStrategy(gradeSequence);

  const [strategy, setStrategy] = useState<'class_teacher_clustered' | 'conflict_free'>(recommended);
  const [seed, setSeed] = useState(0);
  const [fillEmptyOnly, setFillEmptyOnly] = useState(hasDraft);

  useEffect(() => {
    if (open) {
      setStrategy(recommended);
      setSeed(0);
      setFillEmptyOnly(hasDraft);
    }
  }, [open, recommended, hasDraft]);

  const run = () => {
    generate.mutate(
      { streamId, strategy, seed, fillEmptyOnly },
      {
        onSuccess: (result) => {
          if (result.unfilled.length > 0) {
            toast.info(
              `${result.slots_created} slots generated`,
              `${result.unfilled.length} allocation${result.unfilled.length === 1 ? '' : 's'} could not be fully placed.`,
            );
          } else {
            toast.success(`${result.slots_created} slots generated`);
          }
          onGenerated?.(result);
          onClose();
        },
        onError: (err) => toast.error('Generation failed', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Generate timetable draft"
      description="Create a starting layout. You can refine cells manually afterwards."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" loading={generate.isPending} onClick={run}>
            Generate
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-2">
            Strategy
          </label>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setStrategy('class_teacher_clustered')}
              className={cn(
                'text-left rounded-md border p-3 transition-colors duration-fast press',
                strategy === 'class_teacher_clustered'
                  ? 'border-petrol bg-petrol/5'
                  : 'border-line hover:bg-paper-sunk',
              )}
            >
              <div className="flex items-center gap-2">
                <span className="text-small font-medium text-ink">Class-teacher clustered</span>
                {recommended === 'class_teacher_clustered' ? (
                  <span className="text-caption text-petrol font-medium">recommended</span>
                ) : null}
              </div>
              <div className="text-caption text-ink-muted mt-1">
                Best for Playgroup–Grade 3. Places the class teacher's subjects in contiguous morning blocks.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setStrategy('conflict_free')}
              className={cn(
                'text-left rounded-md border p-3 transition-colors duration-fast press',
                strategy === 'conflict_free'
                  ? 'border-petrol bg-petrol/5'
                  : 'border-line hover:bg-paper-sunk',
              )}
            >
              <div className="flex items-center gap-2">
                <span className="text-small font-medium text-ink">Conflict-free distribution</span>
                {recommended === 'conflict_free' ? (
                  <span className="text-caption text-petrol font-medium">recommended</span>
                ) : null}
              </div>
              <div className="text-caption text-ink-muted mt-1">
                Best for Grade 4–9. Places the most-loaded teachers first, avoiding cross-stream conflicts.
              </div>
            </button>
          </div>
        </div>

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Seed (for reproducibility)
          </label>
          <input
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value) || 0)}
            className="h-10 w-32 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
          />
          <p className="text-caption text-ink-muted mt-1">
            Same seed + same data = same output. Change seed for a different layout.
          </p>
        </div>

        {hasDraft ? (
          <label className="flex items-center gap-2 text-small text-ink">
            <input
              type="checkbox"
              checked={fillEmptyOnly}
              onChange={(e) => setFillEmptyOnly(e.target.checked)}
            />
            <span>
              <span className="font-medium">Fill empty cells only</span>
              <span className="block text-caption text-ink-muted">
                Preserve manually-placed slots. Only generate missing cells.
              </span>
            </span>
          </label>
        ) : null}

        {!fillEmptyOnly && hasDraft ? (
          <div className="rounded-md bg-state-warn/5 border border-state-warn/30 p-3 text-caption flex items-start gap-2">
            <Warning size={14} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
            <span className="text-ink">
              Existing draft slots will be cleared before generating.
            </span>
          </div>
        ) : null}
      </div>
    </FormDrawer>
  );
}