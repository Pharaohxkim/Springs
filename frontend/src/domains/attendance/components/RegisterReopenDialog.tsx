import { RegisterReasonDialog } from './RegisterReasonDialog';

export interface RegisterReopenDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  submitting?: boolean;
}

export function RegisterReopenDialog({
  open,
  onClose,
  onConfirm,
  submitting,
}: RegisterReopenDialogProps) {
  return (
    <RegisterReasonDialog
      open={open}
      title="Reopen register"
      description="Marks will be unlocked for editing. The previous submission stays in the audit log."
      placeholder="e.g. Parent reported a correction for a medical appointment"
      minLength={10}
      submitLabel="Reopen"
      submitting={submitting}
      variant="destructive"
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}