import { useEffect, useState } from 'react';
import { Button, Select, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useTimetableTemplates, useTimetableRooms, useAssignStreamTemplate } from '../../hooks';

export interface StreamSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  streamId: string;
  currentTemplateId: string | null;
  onSaved?: () => void;
}

export function StreamSettingsDrawer({
  open,
  onClose,
  streamId,
  currentTemplateId,
  onSaved,
}: StreamSettingsDrawerProps) {
  const toast = useToast();
  const templates = useTimetableTemplates();
  const rooms = useTimetableRooms();
  const assign = useAssignStreamTemplate();
  const [templateId, setTemplateId] = useState(currentTemplateId ?? '');
  const [defaultRoomId, setDefaultRoomId] = useState('');

  useEffect(() => {
    if (open) {
      setTemplateId(currentTemplateId ?? '');
    }
  }, [open, currentTemplateId]);

  const submit = () => {
    if (!templateId) {
      toast.error('Choose a template');
      return;
    }
    assign.mutate(
      { streamId, templateId, defaultRoomId: defaultRoomId || null },
      {
        onSuccess: () => {
          toast.success('Settings saved');
          onSaved?.();
          onClose();
        },
        onError: (err) => toast.error('Save failed', err.message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Stream settings"
      description="Which template governs this stream's timetable, and its default room."
      size="md"
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" onClick={submit} loading={assign.isPending}>
            Save
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Template
          </label>
          <Select
            value={templateId}
            onValueChange={setTemplateId}
            options={[
              { value: '', label: 'Choose template…' },
              ...(templates.data ?? []).map((t) => ({
                value: t.id,
                label: `${t.name}${t.is_default ? ' (default)' : ''} · ${t.lesson_periods} periods`,
              })),
            ]}
          />
          <p className="text-caption text-ink-muted mt-1">
            Unassigned streams fall back to the school's default template.
          </p>
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Default room (optional)
          </label>
          <Select
            value={defaultRoomId}
            onValueChange={setDefaultRoomId}
            options={[
              { value: '', label: 'No default room' },
              ...(rooms.data ?? []).map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
        </div>
      </div>
    </FormDrawer>
  );
}