// details on a particular event of an academic year
import { useState } from 'react';
import { Can } from '@/foundation/permissions';
import { useEventTypes, useCreateEventType, useSetEventTypeActive } from '../hooks';

export default function EventTypesPage() {
  const { data, isLoading, error } = useEventTypes();
  const create = useCreateEventType();
  const setActive = useSetEventTypeActive();
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !label) return;
    await create.mutateAsync({ code: code.toLowerCase().replace(/[^a-z0-9_]/g, '_'), label });
    setCode('');
    setLabel('');
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold">Event types</h1>
        <p className="mt-1 text-sm opacity-70">
          System types are always available. Custom types can be added and deactivated.
        </p>
      </header>

      {isLoading ? <p className="text-sm opacity-70">Loading…</p> : null}
      {error ? <p className="text-sm">Failed to load event types.</p> : null}

      {data ? (
        <ul className="flex flex-col gap-2">
          {data.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
              <div>
                <span className="font-medium">{t.label}</span>
                <span className="ml-2 font-mono text-xs opacity-60">{t.code}</span>
                {t.is_system ? (
                  <span className="ml-2 rounded-md border px-1.5 py-0.5 text-xs opacity-70">system</span>
                ) : null}
              </div>
              <Can permission="academic.calendar.manage">
                {t.is_system ? (
                  <span className="text-xs opacity-60">cannot deactivate</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActive.mutate({ typeId: t.id, isActive: !t.is_active })}
                    className="rounded-md border px-2 py-0.5 text-xs"
                  >
                    {t.is_active ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </Can>
            </li>
          ))}
        </ul>
      ) : null}

      <Can permission="academic.calendar.manage">
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-2 rounded-md border p-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Code</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="rounded-md border px-2 py-1.5 font-mono"
              placeholder="parent_workshop"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Label</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="rounded-md border px-2 py-1.5"
              placeholder="Parent workshop"
            />
          </label>
          <button type="submit" className="rounded-md border px-3 py-1.5 text-sm font-medium">
            Add custom type
          </button>
        </form>
      </Can>
    </div>
  );
}