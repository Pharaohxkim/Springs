import { useEffect, useState } from 'react';
import { Button, Select, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useCreateRoom, useUpdateRoom } from '../../hooks';
import { ROOM_TYPES, ROOM_TYPE_LABELS } from '../../constants';
import type { TimetableRoom } from '../../types';

export interface RoomFormDrawerProps {
  open: boolean;
  onClose: () => void;
  existing?: TimetableRoom | null;
}

export function RoomFormDrawer({ open, onClose, existing }: RoomFormDrawerProps) {
  const toast = useToast();
  const create = useCreateRoom();
  const update = useUpdateRoom();
  const [name, setName] = useState(existing?.name ?? '');
  const [capacity, setCapacity] = useState(existing?.capacity ? String(existing.capacity) : '');
  const [roomType, setRoomType] = useState<'classroom' | 'lab' | 'hall' | 'outdoor' | 'other'>(
    existing?.room_type ?? 'classroom',
  );

  useEffect(() => {
    if (open) {
      setName(existing?.name ?? '');
      setCapacity(existing?.capacity ? String(existing.capacity) : '');
      setRoomType(existing?.room_type ?? 'classroom');
    }
  }, [open, existing?.id]);

  const submit = () => {
    if (!name.trim()) {
      toast.error('Name required');
      return;
    }
    const capNum = capacity.trim() ? Number(capacity) : null;
    if (existing) {
      update.mutate(
        { roomId: existing.id, patch: { name: name.trim(), capacity: capNum, room_type: roomType } },
        {
          onSuccess: () => {
            toast.success('Room updated');
            onClose();
          },
          onError: (err) => toast.error('Save failed', err.message),
        },
      );
    } else {
      create.mutate(
        { name: name.trim(), capacity: capNum, roomType },
        {
          onSuccess: () => {
            toast.success('Room created');
            onClose();
          },
          onError: (err) => toast.error('Save failed', err.message),
        },
      );
    }
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={existing ? 'Edit room' : 'New room'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" onClick={submit} loading={create.isPending || update.isPending}>
            {existing ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Room 12, Lab A, Main Hall"
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
          />
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Type
          </label>
          <Select
            value={roomType}
            onValueChange={(v) => setRoomType(v as typeof roomType)}
            options={ROOM_TYPES.map((t) => ({ value: t, label: ROOM_TYPE_LABELS[t] }))}
          />
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Capacity (optional)
          </label>
          <input
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="e.g. 40"
            className="h-10 w-32 rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink tabular-nums"
          />
        </div>
      </div>
    </FormDrawer>
  );
}