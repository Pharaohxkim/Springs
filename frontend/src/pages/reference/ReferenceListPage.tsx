import { useState } from 'react';
import { Plus, DownloadSimple, DotsThreeVertical, MagnifyingGlass } from '@phosphor-icons/react';
import { ExportButton } from '@/foundation/export';
import {
  PageHeader,
  Button,
  IconButton,
  Input,
  Select,
  StampBadge,
  Avatar,
  ContextMenu,
  EmptyState,
  useToast,
  RuledRule,
} from '@/foundation/design';

const STUDENTS = [
  { id: '1', admission: 'SSA-STD-2026-001', name: 'Amara Njoroge', stream: 'G7A', status: 'active', balance: 12400, attendance: 96 },
  { id: '2', admission: 'SSA-STD-2026-002', name: 'Brian Omondi', stream: 'G7A', status: 'active', balance: 0, attendance: 100 },
  { id: '3', admission: 'SSA-STD-2026-003', name: 'Cynthia Wanjiku', stream: 'G7B', status: 'active', balance: 8200, attendance: 88 },
  { id: '4', admission: 'SSA-STD-2026-004', name: 'David Mwangi', stream: 'G7B', status: 'suspended', balance: 15000, attendance: 62 },
  { id: '5', admission: 'SSA-STD-2026-005', name: 'Esther Kipchoge', stream: 'G8A', status: 'active', balance: 0, attendance: 94 },
];

export default function ReferenceListPage() {
  const [query, setQuery] = useState('');
  const toast = useToast();

  const filtered = STUDENTS.filter(
    (s) => s.name.toLowerCase().includes(query.toLowerCase()) || s.admission.includes(query),
  );

  return (
    <div className="px-6 lg:px-10 py-10 max-w-6xl">
      <PageHeader
        title="Students"
        subtitle="The full register for the current academic year."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'People' }, { label: 'Students' }]}
        actions={
          <>
            <ExportButton
              label="Export"
              csv={{
                filename: `students-${new Date().toISOString().slice(0, 10)}.csv`,
                columns: [
                  { key: 'admission', label: 'Admission' },
                  { key: 'name', label: 'Name' },
                  { key: 'stream', label: 'Stream' },
                  { key: 'status', label: 'Status' },
                  { key: 'balance', label: 'Balance (KES)' },
                  { key: 'attendance', label: 'Attendance (%)' },
                ],
                rows: filtered,
              }}
              xlsx={{
                filename: `students-${new Date().toISOString().slice(0, 10)}.xlsx`,
                sheetName: 'Students',
                columns: [
                  { key: 'admission', label: 'Admission', width: 120 },
                  { key: 'name', label: 'Name', width: 180 },
                  { key: 'stream', label: 'Stream', width: 80 },
                  { key: 'status', label: 'Status', width: 100 },
                  { key: 'balance', label: 'Balance (KES)', width: 120, format: 'currency' },
                  { key: 'attendance', label: 'Attendance (%)', width: 100, format: 'number' },
                ],
                rows: filtered,
              }}
            />
            <Button variant="primary" size="md" onClick={() => toast.success('Coming soon', 'The add dialog is delivered with Domain 2.')}>
              <Plus size={16} weight="bold" />
              Add student
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3 mb-6">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input
            placeholder="Search by name or admission…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="w-32">
          <Select
            value="all"
            onValueChange={() => {}}
            options={[
              { value: 'all', label: 'All grades' },
              { value: 'g7', label: 'Grade 7' },
              { value: 'g8', label: 'Grade 8' },
              { value: 'g9', label: 'Grade 9' },
            ]}
          />
        </div>
        <div className="w-32">
          <Select
            value="all"
            onValueChange={() => {}}
            options={[
              { value: 'all', label: 'All status' },
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
              { value: 'exited', label: 'Exited' },
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No students match your search"
          description="Try clearing filters or checking the spelling of the name or admission number."
          action={
            <Button variant="secondary" onClick={() => setQuery('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Admission
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Name
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Class
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
                  Status
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">
                  Balance
                </th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">
                  Attendance
                </th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast">
                  <td className="px-4 py-3 text-small tabular text-ink-muted">{s.admission}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={s.name} seed={s.admission} size={32} />
                      <span className="text-small text-ink">{s.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-small text-ink">{s.stream}</td>
                  <td className="px-4 py-3">
                    <StampBadge tone={s.status === 'active' ? 'success' : s.status === 'suspended' ? 'warning' : 'draft'}>
                      {s.status}
                    </StampBadge>
                  </td>
                  <td className={`px-4 py-3 text-small tabular text-right ${s.balance > 0 ? 'text-state-danger' : 'text-ink-muted'}`}>
                    {s.balance === 0 ? '—' : `KES ${s.balance.toLocaleString()}`}
                  </td>
                  <td className="px-4 py-3 text-small tabular text-right text-ink">{s.attendance}%</td>
                  <td className="px-4 py-3 text-right">
                    <ContextMenu
                      trigger={
                        <IconButton aria-label="Row actions" size="sm">
                          <DotsThreeVertical size={16} weight="bold" />
                        </IconButton>
                      }
                      items={[
                        { label: 'View profile', onSelect: () => toast.info('Domain 2 territory') },
                        { label: 'Fee statement', onSelect: () => toast.info('Domain 7 territory') },
                        { label: 'Attendance summary', onSelect: () => toast.info('Domain 5 territory') },
                        {
                          label: 'Suspend',
                          destructive: true,
                          separatorBefore: true,
                          onSelect: () => toast.info('Requires identity.permission.grant'),
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        {filtered.length} of {STUDENTS.length} students shown · This page is a design reference, not a live domain
      </p>
    </div>
  );
}