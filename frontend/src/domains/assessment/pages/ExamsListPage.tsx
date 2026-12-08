import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from '@phosphor-icons/react';
import {
  PageHeader, Button, Select, StampBadge, Skeleton, EmptyState, RuledRule,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, SearchInput } from '@/domains/_shared/ui';
import { useYears } from '@/domains/academic';
import { useExams } from '../hooks';
import { ExamStatusBadge, ExamTypeBadge } from '../components/ExamBadges';
import { EXAM_STATUS_LABELS, EXAM_TYPE_LABELS } from '../constants';

export default function ExamsListPage() {
  const nav = useNavigate();
  const years = useYears();
  const [yearId, setYearId] = useState('');
  const [examType, setExamType] = useState('');
  const [status, setStatus] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState('');

  const exams = useExams({
    year_id: yearId || null,
    exam_type: examType || null,
    status: status || null,
    include_inactive: includeInactive,
  });

  const items = exams.data?.items ?? [];
  const filtered = search
    ? items.filter((e) => e.name.toLowerCase().includes(search.toLowerCase()))
    : items;

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Exams"
        subtitle="Every exam across the school."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Assessment', to: '/assessment' },
          { label: 'Exams' },
        ]}
        actions={
          <Can permission="assessment.exam.create">
            <Button variant="primary" size="md" onClick={() => nav('/assessment/exams/new')}>
              <Plus size={16} weight="bold" />
              Create exam
            </Button>
          </Can>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <SearchInput value={search} onChange={setSearch} placeholder="Search exam name…" />
        <div className="w-44">
          <Select
            value={yearId}
            onValueChange={setYearId}
            options={[
              { value: '', label: 'All years' },
              ...(years.data ?? []).map((y) => ({ value: y.id, label: y.name })),
            ]}
          />
        </div>
        <div className="w-40">
          <Select
            value={examType}
            onValueChange={setExamType}
            options={[
              { value: '', label: 'All types' },
              ...Object.entries(EXAM_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l })),
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            value={status}
            onValueChange={setStatus}
            options={[
              { value: '', label: 'Any status' },
              ...Object.entries(EXAM_STATUS_LABELS).map(([v, l]) => ({ value: v, label: l })),
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => setIncludeInactive((v) => !v)}
          className={`rounded-md border px-2 py-1.5 text-caption transition-colors duration-fast press ${
            includeInactive
              ? 'border-petrol/40 bg-petrol/10 text-ink font-medium'
              : 'border-line text-ink-muted hover:text-ink'
          }`}
        >
          Include inactive
        </button>
      </div>

      {exams.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-md" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No exams found"
          description={
            search || yearId || examType || status
              ? 'Try clearing filters.'
              : 'Exams are auto-created when terms are added. Or create one manually.'
          }
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-paper-sunk text-left">
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Exam</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Type</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Status</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium hidden md:table-cell">Entry window</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right hidden lg:table-cell">Streams</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right hidden lg:table-cell">Markers</th>
                <th className="px-4 py-2.5 text-micro uppercase tracking-[0.08em] text-ink-muted font-medium text-right">Versions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => nav(`/assessment/exams/${e.id}`)}
                  className="border-t border-line hover:bg-paper-sunk/40 transition-colors duration-fast cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <div className="text-small font-medium text-ink">
                      {e.name}
                      {!e.is_active ? (
                        <span className="ml-2 text-caption text-ink-muted italic">(inactive)</span>
                      ) : null}
                    </div>
                    <div className="text-caption text-ink-muted">{e.year_name} · {e.term_name}</div>
                  </td>
                  <td className="px-4 py-3"><ExamTypeBadge type={e.exam_type} /></td>
                  <td className="px-4 py-3"><ExamStatusBadge status={e.status} /></td>
                  <td className="px-4 py-3 text-caption text-ink-muted tabular-nums hidden md:table-cell">
                    {e.entry_open_at
                      ? `${new Date(e.entry_open_at).toLocaleDateString('en-GB')} → ${e.entry_close_at ? new Date(e.entry_close_at).toLocaleDateString('en-GB') : '—'}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums text-ink hidden lg:table-cell">
                    {e.streams_count}
                  </td>
                  <td className="px-4 py-3 text-right text-small tabular-nums hidden lg:table-cell">
                    <span className={e.markers_assigned_count < e.streams_count && e.streams_count > 0 ? 'text-state-warn' : 'text-ink'}>
                      {e.markers_assigned_count}/{e.streams_count}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-caption tabular-nums text-ink-muted">
                    {e.versions_count > 0 ? `v${e.versions_count}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RuledRule className="mt-6" />
      <p className="text-caption text-ink-muted mt-4">
        {filtered.length} of {exams.data?.total ?? 0} exam{(exams.data?.total ?? 0) === 1 ? '' : 's'} shown
      </p>
    </PageWrapper>
  );
}