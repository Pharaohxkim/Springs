import { useState } from 'react';
import { Button, useToast } from '@/foundation/design';
import { SubjectColorPicker } from './SubjectColorPicker';
import type { CreateSubjectPayload, SubjectDetail } from '../types';

export interface SubjectFormProps {
  mode: 'create' | 'edit';
  initial?: SubjectDetail | null;
  onCancel: () => void;
  onSubmitCreate?: (payload: CreateSubjectPayload) => Promise<void>;
  onSubmitEdit?: (patch: CreateSubjectPayload) => Promise<void>;
}

export function SubjectForm({ mode, initial, onCancel, onSubmitCreate, onSubmitEdit }: SubjectFormProps) {
  const toast = useToast();
  const [code, setCode] = useState(initial?.code ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [color, setColor] = useState(initial?.color ?? '#4A6FA5');
  const [isAcademic, setIsAcademic] = useState(initial?.is_academic ?? true);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      toast.error('Required fields', 'Code and name are required.');
      return;
    }
    setSubmitting(true);
    try {
      const payload: CreateSubjectPayload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || null,
        color,
        is_academic: isAcademic,
      };
      if (mode === 'create') await onSubmitCreate?.(payload);
      else await onSubmitEdit?.(payload);
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-4">
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Code *
          </label>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            disabled={mode === 'edit'}
            placeholder="MAT"
            maxLength={16}
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink font-mono uppercase disabled:opacity-60"
          />
          {mode === 'edit' ? (
            <p className="text-caption text-ink-muted mt-1">Code is immutable.</p>
          ) : null}
        </div>
        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Name *
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mathematics"
            maxLength={120}
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
          />
        </div>
      </div>

      <div>
        <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
          Description
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="What this subject covers"
          className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
        />
      </div>

      <div>
        <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
          Color
        </label>
        <SubjectColorPicker value={color} onChange={setColor} />
        <p className="text-caption text-ink-muted mt-2">
          Used to color this subject's cells in the timetable.
        </p>
      </div>

      <label className="flex items-start gap-2 text-small text-ink">
        <input
          type="checkbox"
          checked={isAcademic}
          onChange={(e) => setIsAcademic(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          <span className="font-medium">Academic subject</span>
          <span className="block text-caption text-ink-muted">
            Academic subjects can appear in exams, marks, and report cards. Non-academic subjects (e.g. PE) appear in timetables only.
          </span>
        </span>
      </label>

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" size="md" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="md" type="submit" loading={submitting}>
          {mode === 'create' ? 'Create subject' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}