import { useMemo } from 'react';
import type { Permission } from '@/foundation/permissions';
import type { PermissionDefinition } from '../types';

export function PermissionMatrix({
  catalog,
  selected,
  onChange,
  disabled,
}: {
  catalog: PermissionDefinition[];
  selected: Set<Permission>;
  onChange: (next: Set<Permission>) => void;
  disabled?: boolean;
}) {
  const grouped = useMemo(() => {
    const m = new Map<string, PermissionDefinition[]>();
    for (const p of catalog) {
      const arr = m.get(p.domain) ?? [];
      arr.push(p);
      m.set(p.domain, arr);
    }
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [catalog]);

  const toggle = (code: Permission) => {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code); else next.add(code);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {grouped.map(([domain, items]) => (
        <fieldset key={domain} className="rounded-md border p-3">
          <legend className="px-1 text-sm font-semibold">{domain}</legend>
          <div className="flex flex-col gap-1">
            {items.map((p) => (
              <label key={p.code} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selected.has(p.code)}
                  onChange={() => toggle(p.code)}
                  disabled={disabled}
                />
                <span className="font-mono text-xs opacity-70">{p.code}</span>
                <span className="opacity-70">{p.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}