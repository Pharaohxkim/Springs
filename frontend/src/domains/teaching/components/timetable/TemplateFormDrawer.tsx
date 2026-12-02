import { useEffect, useState } from 'react';
import { Button, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useCreateTimetableTemplate, useUpdateTimetableTemplate } from '../../hooks';
import type { TimetableTemplateDetail } from '../../types';

export interface TemplateFormDrawerProps {
  open: boolean;
  onClose: () => void;
  existing?: TimetableTemplateDetail | null;
  onSaved?: (id: string) => void;
}

export function TemplateFormDrawer({
  open,
  onClose,
  existing,
  onSaved,
}: TemplateFormDrawerProps) {
  const toast = useToast();
  const create = useCreateTimetableTemplate();
  const update = useUpdateTimetableTemplate();
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');

  useEffect(() => {
    if (open) {
      setName(existing?.name ?? '');
      setDescription(existing?.description ?? '');
    }
  }, [open, existing?.id]);

  const submit = () => {
    if (!name.trim()) {
      toast.error('Name required');
      return;
    }
    if (existing) {
      update.mutate(
        { templateId: existing.id, patch: { name: name.trim(), description: description.trim() || null } },
        {
          onSuccess: () => {
            toast.success('Template updated');
            onSaved?.(existing.id);
            onClose();
          },
          onError: (err) => toast.error('Save failed', err.message),
        },
      );
    } else {
      create.mutate(
        { name: name.trim(), description: description.trim() || null },
        {
          onSuccess: (id) => {
            toast.success('Template created');
            onSaved?.(id);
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
      title={existing ? 'Edit template' : 'New template'}
      size="md"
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
            placeholder="e.g. Default, Ramadan, Exam week"
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
          />
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>
      </div>
    </FormDrawer>
  );
}