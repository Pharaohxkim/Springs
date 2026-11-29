import { useEffect, useState } from 'react';
import { Button, Separator, useToast } from '@/foundation/design';
import { FormDrawer } from '@/domains/_shared/ui';
import { useDeactivateStaff } from '../hooks';
import type { StaffDetail } from '../types';

export interface DeactivateStaffDrawerProps {
  open: boolean;
  onClose: () => void;
  staff: StaffDetail;
  onDone?: () => void;
}

export function DeactivateStaffDrawer({
  open,
  onClose,
  staff,
  onDone,
}: DeactivateStaffDrawerProps) {
  const toast = useToast();
  const deactivate = useDeactivateStaff();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) setReason('');
  }, [open]);

  const run = () => {
    if (reason.trim().length < 10) {
      toast.error('Reason required', 'At least 10 characters.');
      return;
    }
    deactivate.mutate(
      { staffId: staff.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success('Staff deactivated', staff.full_name);
          onDone?.();
        },
        onError: (err) => toast.error('Deactivation failed', (err as Error).message),
      },
    );
  };

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title={`Deactivate ${staff.full_name}`}
      description="This ends employment and revokes all active roles. The action cannot be undone from this drawer."
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose}>Cancel</Button>
          <Button
            variant="destructive"
            size="md"
            loading={deactivate.isPending}
            onClick={run}
          >
            Deactivate staff
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-md bg-state-danger/5 border border-state-danger/20 p-4 text-small">
          <strong className="text-ink font-medium block mb-2">This will:</strong>
          <ul className="list-disc list-inside text-ink-muted space-y-1">
            <li>Set <strong className="text-ink">{staff.full_name}</strong> to Exited</li>
            <li>
              Revoke{' '}
              <strong className="text-ink tabular-nums">{staff.active_roles.length}</strong>{' '}
              active role{staff.active_roles.length === 1 ? '' : 's'}
              {staff.active_roles.length > 0 ? (
                <>
                  {' '}(
                  <span className="font-mono text-caption">
                    {staff.active_roles.map((r) => r.role_code).join(', ')}
                  </span>
                  )
                </>
              ) : null}
            </li>
            <li>Stamp the exit date as today</li>
            <li>Notify admins</li>
          </ul>
          <p className="mt-3 text-caption text-ink-muted">
            The user can no longer perform any privileged actions. Sessions are not revoked automatically — existing sessions will fail on the next permission check.
          </p>
        </div>

        <div>
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Reason (required, ≥ 10 characters)
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="e.g. Resignation — notice served to HR on 15 Nov"
            className="w-full rounded-md border border-line-input bg-paper-raised px-3 py-2 text-small text-ink"
          />
        </div>

        <Separator />

        <p className="text-caption text-ink-muted">
          To rehire later, reactivate the staff record. Roles must be re-assigned manually.
        </p>
      </div>
    </FormDrawer>
  );
}