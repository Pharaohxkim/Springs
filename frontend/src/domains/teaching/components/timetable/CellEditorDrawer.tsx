import { useEffect, useMemo, useState } from 'react';
import { Button, Select, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useStreamAllocationSummary } from '../../hooks';
import { useUpsertSlot, useClearSlot, useTimetableRooms } from '../../hooks';
import { DAY_LABELS } from '../../constants';
import type { TimetableSlotItem } from '../../types';

export interface CellEditorDrawerProps {
  open: boolean;
  onClose: () => void;
  streamId: string;
  day: number;
  period: number;
  existingSlot: TimetableSlotItem | null;
  onSaved?: () => void;
}

export function CellEditorDrawer({
  open,
  onClose,
  streamId,
  day,
  period,
  existingSlot,
  onSaved,
}: CellEditorDrawerProps) {
  const toast = useToast();
  const summary = useStreamAllocationSummary(open ? streamId : undefined);
  const rooms = useTimetableRooms();
  const upsert = useUpsertSlot();
  const clear = useClearSlot();

  const [allocationId, setAllocationId] = useState(existingSlot?.allocation_id ?? '');
  const [roomId, setRoomId] = useState(existingSlot?.room_id ?? '');

  useEffect(() => {
    if (open) {
      setAllocationId(existingSlot?.allocation_id ?? '');
      setRoomId(existingSlot?.room_id ?? '');
    }
  }, [open, existingSlot?.id]);

  const allocationOptions = useMemo(() => {
    const subs = summary.data?.subjects.filter((s) => s.allocation_id) ?? [];
    return [
      { value: '', label: 'Choose subject…' },
      ...subs.map((s) => ({
        value: s.allocation_id!,
        label: `${s.name}${s.teacher_name ? ` · ${s.teacher_name}` : ''}`,
      })),
    ];
  }, [summary.data]);

  const roomOptions = [
    { value: '', label: 'No room' },
    ...(rooms.data ?? []).map((r) => ({ value: r.id, label: r.name })),
  ];

  const submit = () => {
    if (!allocationId) {
      toast.error('Choose a subject', 'A subject (and teacher) is required.');
      return;
    }
    upsert.mutate(
      {
        streamId,
        day,
        period,
        allocationId,
        roomId: roomId || null,
      },
      {
        onSuccess: () => {
          toast.success(existingSlot ? 'Slot updated' : 'Slot added');
          onSaved?.();
          onClose();
        },
        onError: (err) => toast.error('Save failed', err.message),
      },
    );
  };

  const remove = () => {
    if (!existingSlot) return;
    clear.mutate(
      { streamId, day, period },
      {
        onSuccess: () => {
          toast.success('Slot removed');
          onSaved?.();
          onClose();
        },
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={`${DAY_LABELS[day]} · Period ${period}`}
      description={existingSlot ? `Currently ${existingSlot.subject_name}` : 'Assign a subject to this slot.'}
      size="sm"
      footer={
        <>
          {existingSlot ? (
            <Button variant="destructive-ghost" size="md" onClick={remove} className="mr-auto">
              Remove
            </Button>
          ) : null}
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" loading={upsert.isPending} onClick={submit}>
            {existingSlot ? 'Save' : 'Add slot'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Subject & teacher
          </label>
          <Select
            value={allocationId}
            onValueChange={setAllocationId}
            options={allocationOptions}
          />
          {summary.isLoading ? (
            <p className="text-caption text-ink-muted mt-1">Loading allocations…</p>
          ) : (summary.data?.subjects.filter((s) => s.allocation_id) ?? []).length === 0 ? (
            <p className="text-caption text-state-warn mt-1">
              No allocations exist for this stream. Assign teachers in Allocations first.
            </p>
          ) : null}
        </div>

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Room
          </label>
          <Select value={roomId} onValueChange={setRoomId} options={roomOptions} />
        </div>

        <Separator />

        <p className="text-caption text-ink-muted">
          Room is optional. Leave blank if rooms aren't tracked for this stream.
        </p>
      </div>
    </FormDrawer>
  );
}