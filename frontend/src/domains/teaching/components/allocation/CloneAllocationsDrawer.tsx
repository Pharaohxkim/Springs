import { useState } from 'react';
import { ArrowRight, Info } from '@phosphor-icons/react';
import { Button, Select, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useYears } from '@/domains/academic';
import { useCloneAllocations } from '../../hooks';

export interface CloneAllocationsDrawerProps {
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}

export function CloneAllocationsDrawer({ open, onClose, onDone }: CloneAllocationsDrawerProps) {
  const toast = useToast();
  const years = useYears();
  const clone = useCloneAllocations();
  const [fromYearId, setFromYearId] = useState('');
  const [toYearId, setToYearId] = useState('');

  const yearOptions = (years.data ?? []).map((y) => ({
    value: y.id,
    label: `${y.name}${y.is_current ? ' · current' : ''}${y.locked_at ? ' · locked' : ''}`,
  }));

  const canRun = !!fromYearId && !!toYearId && fromYearId !== toYearId;

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Clone allocations"
      description="Copy allocations from one year to another. Streams are matched by grade and name."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={!canRun}
            loading={clone.isPending}
            onClick={() =>
              clone.mutate(
                { fromYearId, toYearId },
                {
                  onSuccess: (res) => {
                    const msg =
                      res.skipped.length === 0
                        ? `${res.cloned} allocation${res.cloned === 1 ? '' : 's'} cloned`
                        : `${res.cloned} cloned, ${res.skipped.length} skipped`;
                    toast.success('Clone complete', msg);
                    if (res.skipped.length > 0) {
                      console.warn('Clone skipped:', res.skipped);
                    }
                    onDone?.();
                    onClose();
                  },
                  onError: (err) => toast.error('Clone failed', err.message),
                },
              )
            }
          >
            Clone allocations
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 text-caption text-ink-muted">
          <Info size={14} weight="bold" />
          <span>
            Allocations are only created where a matching stream + teacher exists in the target year.
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-end">
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              From year
            </label>
            <Select
              value={fromYearId}
              onValueChange={setFromYearId}
              options={[{ value: '', label: 'Choose…' }, ...yearOptions]}
            />
          </div>
          <ArrowRight size={16} className="text-ink-muted mb-2.5" weight="bold" />
          <div>
            <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
              To year
            </label>
            <Select
              value={toYearId}
              onValueChange={setToYearId}
              options={[{ value: '', label: 'Choose…' }, ...yearOptions]}
            />
          </div>
        </div>

        <Separator />

        <div className="rounded-md bg-paper-sunk/60 border border-line p-3 text-caption text-ink-muted">
          <strong className="text-ink font-medium block mb-1">Skips include:</strong>
          <ul className="list-disc list-inside space-y-0.5">
            <li>Streams that don't exist in the target year</li>
            <li>Teachers no longer active staff</li>
            <li>Subjects that have been deactivated</li>
            <li>Allocations that already exist on the target stream</li>
          </ul>
        </div>
      </div>
    </FormDrawer>
  );
}