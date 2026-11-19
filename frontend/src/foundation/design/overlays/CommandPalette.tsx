import * as Dialog from '@radix-ui/react-dialog';
import { MagnifyingGlass, ArrowRight } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../cn';

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  group?: string;
  action: () => void;
}

let commandRegistry: CommandItem[] = [];
export function registerCommands(items: CommandItem[]): void {
  commandRegistry = [...commandRegistry, ...items];
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    if (!query.trim()) return commandRegistry;
    const q = query.toLowerCase();
    return commandRegistry.filter(
      (c) => c.label.toLowerCase().includes(q) || c.hint?.toLowerCase().includes(q),
    );
  }, [query]);

  const grouped = useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      const group = item.group ?? 'General';
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(item);
    }
    return map;
  }, [filtered]);

  const flat = useMemo(() => Array.from(grouped.values()).flat(), [grouped]);

  const run = (item: CommandItem) => {
    setOpen(false);
    item.action();
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/25 data-[state=open]:animate-in data-[state=open]:fade-in duration-base" />
        <Dialog.Content
          className="fixed z-50 left-1/2 top-[15%] -translate-x-1/2 w-[calc(100vw-2rem)] max-w-lg bg-paper-raised border border-line rounded-lg shadow-elev3 flex flex-col max-h-[70vh] overflow-hidden data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95 duration-base ease-enter"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((v) => Math.min(v + 1, flat.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((v) => Math.max(v - 1, 0));
            } else if (e.key === 'Enter' && flat[active]) {
              run(flat[active]);
            }
          }}
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <div className="flex items-center gap-2 px-4 border-b border-line">
            <MagnifyingGlass size={16} className="text-ink-muted" />
            <input
              autoFocus
              placeholder="Type a command…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-body py-3 outline-none placeholder:text-ink-faint"
            />
          </div>
          <div className="overflow-y-auto p-2">
            {flat.length === 0 && (
              <p className="text-small text-ink-muted px-3 py-4">No commands match.</p>
            )}
            {Array.from(grouped.entries()).map(([group, items]) => (
              <div key={group} className="mb-1">
                <p className="text-micro uppercase tracking-[0.08em] text-ink-muted px-3 py-1.5">{group}</p>
                {items.map((item) => {
                  const idx = flat.indexOf(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => run(item)}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3 py-2 rounded-sm text-left text-small',
                        idx === active ? 'bg-paper-sunk text-ink' : 'text-ink',
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span>{item.label}</span>
                        {item.hint && <span className="text-caption text-ink-muted">{item.hint}</span>}
                      </span>
                      <ArrowRight size={12} className="text-ink-faint" />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}