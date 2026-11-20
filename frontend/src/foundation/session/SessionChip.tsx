import { useState } from 'react';
import { DevicesSheet } from './DevicesSheet';
import { useMyDevices } from './useMyDevices';

export function SessionChip() {
  const { data: devices = [] } = useMyDevices();
  const [open, setOpen] = useState(false);

  const active = devices.filter((d) => !d.revoked_at).length;
  const label = active === 1 ? '1 device' : `${active} devices`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="touch-target press text-caption text-ink-muted hover:text-ink border border-line rounded-md px-3 py-1.5 hover:border-line-strong transition-colors duration-fast"
        aria-label="Manage devices"
      >
        {label}
      </button>
      <DevicesSheet open={open} onOpenChange={setOpen} />
    </>
  );
}