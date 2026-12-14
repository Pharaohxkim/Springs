// Audit logs paage
import { useState } from 'react';
import { ExportButton } from '@/foundation/export';
import { PageHeader, RuledRule } from '@/foundation/design';
import { PageWrapper, SearchInput, DataTable } from '@/domains/_shared/ui';
import { useAuditLog } from '../hooks';

export default function AuditLogPage() {
  const [eventType, setEventType] = useState('');
  const { data, isLoading, error, refetch } = useAuditLog({ event_type: eventType || null });
  const items = data?.items ?? [];

  const csvRows = items.map((e) => ({
    created_at: e.created_at,
    event_type: e.event_type,
    actor_id: e.actor_id ?? '',
    subject_user_id: e.subject_user_id ?? '',
    target_ref: e.target_ref ?? '',
  }));

  return (
    <PageWrapper>
      <PageHeader
        title="Audit log"
        subtitle="Every mutating action across the system, with actor, target, and timestamp."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Identity', to: '/identity/users' },
          { label: 'Audit' },
        ]}
        actions={
          <ExportButton
            label="Export CSV"
            csv={{
              filename: `audit-${new Date().toISOString().slice(0, 10)}.csv`,
              columns: [
                { key: 'created_at', label: 'Time' },
                { key: 'event_type', label: 'Event' },
                { key: 'actor_id', label: 'Actor' },
                { key: 'subject_user_id', label: 'Subject' },
                { key: 'target_ref', label: 'Target' },
              ],
              rows: csvRows,
            }}
          />
        }
      />

      <div className="mb-6">
        <SearchInput
          value={eventType}
          onChange={setEventType}
          placeholder="Filter by event type (e.g. role.granted)…"
          className="relative min-w-[240px] max-w-md"
        />
      </div>

      <DataTable
        loading={isLoading}
        error={error}
        onRetry={() => { void refetch(); }}
        rows={items}
        rowKey={(e) => e.id}
        empty={{
          title: 'No audit entries',
          description: 'Actions appear here as they happen across every domain.',
        }}
        columns={[
          {
            key: 'created',
            header: 'Time',
            cell: (e) => <span className="text-caption tabular-nums text-ink-muted">{new Date(e.created_at).toLocaleString()}</span>,
          },
          {
            key: 'event',
            header: 'Event',
            cell: (e) => <span className="text-small font-mono text-ink">{e.event_type}</span>,
          },
          {
            key: 'actor',
            header: 'Actor',
            cell: (e) => <span className="text-caption font-mono text-ink-muted">{e.actor_id?.slice(0, 8) ?? '—'}</span>,
            hideOnMobile: true,
          },
          {
            key: 'subject',
            header: 'Subject',
            cell: (e) => <span className="text-caption font-mono text-ink-muted">{e.subject_user_id?.slice(0, 8) ?? '—'}</span>,
            hideOnMobile: true,
          },
          {
            key: 'target',
            header: 'Target',
            cell: (e) => <span className="text-caption text-ink-muted">{e.target_ref ?? '—'}</span>,
          },
        ]}
        footer={
          <>
            <RuledRule className="mb-3" />
            <span>{items.length} entries{eventType ? ` · filtered by "${eventType}"` : ''}</span>
          </>
        }
      />
    </PageWrapper>
  );
}