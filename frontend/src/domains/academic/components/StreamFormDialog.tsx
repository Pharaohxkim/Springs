// streams
import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';
import { ClassTeacherPicker } from './ClassTeacherPicker';
import { useGrades, useSuggestStreamName } from '../hooks';

export interface StreamFormValues {
  year_id: string;
  grade_id: string;
  name: string;
  capacity: number | null;
  class_teacher_id: string | null;
}

export interface StreamFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: StreamFormValues) => Promise<void> | void;
  yearId: string;
  yearLocked: boolean;
  initial?: Partial<StreamFormValues>;
  mode: 'create' | 'edit';
}

export function StreamFormDialog({
  open,
  onClose,
  onSubmit,
  yearId,
  yearLocked,
  initial,
  mode,
}: StreamFormDialogProps) {
  const grades = useGrades();
  const suggest = useSuggestStreamName();

  const [gradeId, setGradeId] = useState<string>(initial?.grade_id ?? '');
  const [name, setName] = useState<string>(initial?.name ?? '');
  const [capacity, setCapacity] = useState<string>(
    initial?.capacity != null ? String(initial.capacity) : '',
  );
  const [classTeacherId, setClassTeacherId] = useState<string | null>(
    initial?.class_teacher_id ?? null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  // For create mode, auto-suggest name when grade changes and name is empty/auto-suggested
  useEffect(() => {
    if (mode !== 'create') return;
    if (!gradeId) return;
    if (name.length > 0 && !name.startsWith('Grade') && !name.startsWith('Playgroup') && !name.startsWith('Pre-Primary')) {
      // admin typed a custom name; don't override
      return;
    }
    suggest.mutate(
      { yearId, gradeId },
      {
        onSuccess: (suggested) => {
          setName(suggested);
        },
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradeId, yearId, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeId || !name.trim()) {
      setError('Grade and name are required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        year_id: yearId,
        grade_id: gradeId,
        name: name.trim(),
        capacity: capacity.trim() ? parseInt(capacity, 10) : null,
        class_teacher_id: classTeacherId,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'Create stream' : 'Edit stream'}
      description={
        yearLocked
          ? 'The academic year is locked. Streams cannot be modified.'
          : undefined
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Grade</span>
          <select
            required
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
            disabled={mode === 'edit' || grades.isLoading || yearLocked}
            className="rounded-md border px-2 py-1.5"
          >
            <option value="">—</option>
            {(grades.data ?? [])
              .filter((g) => g.is_active)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={yearLocked}
            className="rounded-md border px-2 py-1.5"
            placeholder="Grade 1 · A"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Capacity (optional)</span>
          <input
            inputMode="numeric"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            disabled={yearLocked}
            className="rounded-md border px-2 py-1.5"
            placeholder="30"
          />
        </label>

        <ClassTeacherPicker
          value={classTeacherId}
          onChange={setClassTeacherId}
          disabled={yearLocked}
        />

        {error ? <p className="text-sm">{error}</p> : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border px-3 py-1.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || yearLocked}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            {submitting ? 'Saving…' : mode === 'create' ? 'Create' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}