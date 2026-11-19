// the school days - creating and overiding
import { useState } from 'react';
import { Dialog } from './Dialog';
import { useSetSchoolDayOverride, useClearSchoolDayOverride } from '../hooks';

export interface SchoolDayOverrideDialogProps {
  open: boolean;
  onClose: () => void;
  date: string; // YYYY-MM-DD
  existing?: { is_school_day: boolean; reason: string | null } | null;
}

export function SchoolDayOverrideDialog({ open, onClose, date, existing }: SchoolDayOverrideDialogProps) {
  const set = useSetSchoolDayOverride();
  const clear = useClearSchoolDayOverride();
  const [isSchoolDay, setIsSchoolDay] = useState(existing?.is_school_day ?? false);
  const [reason, setReason] = useState(existing?.reason ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    if (reason.trim().length < 3) {
      setError('Reason required (at least 3 characters).');
      return;
    }
    try {
      await set.mutateAsync({ date, isSchoolDay, reason: reason.trim() });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleClear = async () => {
    try {
      await clear.mutateAsync(date);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`School day override — ${date}`}
      description="Override whether this date counts as a school day."
    >
      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="override-mode"
            checked={isSchoolDay}
            onChange={() => setIsSchoolDay(true)}
          />
          <span>Count as school day</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="override-mode"
            checked={!isSchoolDay}
            onChange={() => setIsSchoolDay(false)}
          />
          <span>Do not count (holiday/weekend makeup)</span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Reason (required)</span>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="rounded-md border px-2 py-1.5"
            placeholder="e.g. Sports day makeup"
          />
        </label>

        {error ? <p className="text-sm">{error}</p> : null}

        <div className="flex flex-wrap justify-end gap-2">
          {existing ? (
            <button
              type="button"
              onClick={handleClear}
              className="mr-auto rounded-md border px-3 py-1.5 text-sm"
            >
              Clear override
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            Save
          </button>
        </div>
      </div>
    </Dialog>
  );
}