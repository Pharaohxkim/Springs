import { useState } from 'react';
import { ExportButton } from '@/foundation/export';
import { useAuditLog } from '../hooks';

export default function AuditLogPage() {
  const [eventType, setEventType] = useState('');
  const { data, isLoading, error } = useAuditLog({ event_type: eventType || null });
  const items = data?.items ?? [];

  const csvRows = items.map((e) => ({
    created_at: e.created_at,
    event_type: e.event_type,
    actor_id: e.actor_id ?? '',
    subject_user_id: e.subject_user_id ?? '',
    target_ref: e.target_ref ?? '',
  }));

  return (
    <div className="flex flex-col gap-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Audit log</h1>
        <ExportButton
          filename="identity-audit.csv"
          rows={csvRows}
          columns={[
            { key: 'created_at', label: 'Time' },
            { key: 'event_type', label: 'Event' },
            { key: 'actor_id', label: 'Actor' },
            { key: 'subject_user_id', label: 'Subject' },
            { key: 'target_ref', label: 'Target' },
          ]}
        />
      </header>

      <input
        value={eventType}
        onChange={(e) => setEventType(e.target.value)}
        placeholder="Filter by event type (e.g. role.granted)"
        className="max-w-md rounded-md border px-3 py-1.5 text-sm"
      />

      {isLoading && <div className="text-sm opacity-70">Loading…</div>}
      {error && <div className="text-sm">Failed to load audit log.</div>}

      {!isLoading && !error && (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Time</th>
              <th>Event</th>
              <th>Actor</th>
              <th>Subject</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id} className="border-b">
                <td className="py-1 text-xs">{new Date(e.created_at).toLocaleString()}</td>
                <td className="font-mono text-xs">{e.event_type}</td>
                <td className="font-mono text-xs">{e.actor_id?.slice(0, 8) ?? '—'}</td>
                <td className="font-mono text-xs">{e.subject_user_id?.slice(0, 8) ?? '—'}</td>
                <td className="text-xs">{e.target_ref ?? '—'}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={5} className="py-4 text-center opacity-70">No entries.</td></tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}