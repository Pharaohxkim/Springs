import { useEffect, useState } from 'react';
import { X } from '@phosphor-icons/react';
import { Button } from '@/foundation/design';

export interface RegisterReasonDialogProps {
  open: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  minLength?: number;
  submitLabel?: string;
  submitting?: boolean;
  variant?: 'primary' | 'destructive';
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export function RegisterReasonDialog({
  open,
  title,
  description,
  placeholder,
  minLength = 10,
  submitLabel = 'Confirm',
  submitting,
  variant = 'primary',
  onCancel,
  onConfirm,
}: RegisterReasonDialogProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) setReason('');
  }, [open]);

  if (!open) return null;

  const valid = reason.trim().length >= minLength;

  return (
    <div
      className="fixed inset-0 bg-ink/40 z-50 flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-paper-raised rounded-lg border border-line shadow-elev3 max-w-md w-full p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-2">
          <div>
            <h3 className="text-h4 font-display text-ink">{title}</h3>
            {description ? (
              <p className="text-caption text-ink-muted mt-1">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="rounded-md p-1.5 text-ink-muted hover:bg-paper-sunk"
          >
            <X size={14} weight="bold" />
          </button>
        </div>

        <label className="block mt-3">
          <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Reason ({minLength}+ chars)
          </span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder={placeholder ?? 'Explain why'}
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
            autoFocus
          />
        </label>

        <p className="text-caption text-ink-muted mt-1 tabular-nums">
          {reason.trim().length} / {minLength} minimum
        </p>

        <div className="flex justify-end gap-2 mt-4">
          <Button variant="secondary" size="md" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant={variant === 'destructive' ? 'destructive' : 'primary'}
            size="md"
            disabled={!valid}
            loading={submitting}
            onClick={() => onConfirm(reason.trim())}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}