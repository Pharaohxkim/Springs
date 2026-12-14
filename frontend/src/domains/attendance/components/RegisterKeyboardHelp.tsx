import { X } from '@phosphor-icons/react';

export function RegisterKeyboardHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const shortcuts: Array<[string, string]> = [
    ['P', 'Mark present, advance down'],
    ['A', 'Mark absent, advance down'],
    ['L', 'Mark late, advance down'],
    ['↓ / j', 'Navigate down'],
    ['↑ / k', 'Navigate up'],
    ['Ctrl+S / ⌘+S', 'Force save'],
    ['?', 'Toggle this help'],
    ['Esc', 'Close help / blur field'],
  ];

  return (
    <div
      className="fixed inset-0 bg-ink/40 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-paper-raised rounded-lg border border-line shadow-elev3 max-w-md w-full p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-h4 font-display text-ink">Keyboard shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1.5 text-ink-muted hover:bg-paper-sunk"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
        <table className="w-full">
          <tbody>
            {shortcuts.map(([k, v]) => (
              <tr key={k} className="border-t border-line first:border-t-0">
                <td className="py-2 pr-3 text-caption text-ink font-mono whitespace-nowrap">
                  {k}
                </td>
                <td className="py-2 text-caption text-ink-muted">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-caption text-ink-muted mt-3">
          Shortcuts are disabled while typing in a text field.
        </p>
      </div>
    </div>
  );
}