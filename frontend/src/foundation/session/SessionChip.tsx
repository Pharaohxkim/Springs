import { useState } from 'react';
import { DevicesSheet } from './DevicesSheet';
import { useMyDevices } from './useMyDevices';

export function SessionChip() {
  const { data: devices = [], error, isLoading } = useMyDevices();
  const [open, setOpen] = useState(false);

  const active = devices.filter((d) => !d.revoked_at).length;
  let label: string;
  if (error) label = 'Devices unavailable';
  else if (isLoading) label = 'Loading devices...';
  else label = active === 1 ? '1 device' : `${String(active)} devices`;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
        className="touch-target press text-caption text-ink-muted hover:text-ink border border-line rounded-md px-3 py-1.5 hover:border-line-strong transition-colors duration-fast"
        aria-label="Manage devices"
        title={error?.message}
      >
        {label}
      </button>
      <DevicesSheet open={open} onOpenChange={setOpen} />
    </>
  );
}