// details on a stream on a particular grade 
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import {
  useStreams,
  useGrades,
  useYears,
  useCreateStream,
  useCloneStreams,
} from '../hooks';
import { StreamFormDialog } from '../components/StreamFormDialog';
import { Dialog } from '../components/Dialog';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useIsDesktop } from '../hooks/useMediaQuery';

function CloneDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const years = useYears();
  const clone = useCloneStreams();
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<number | null>(null);

  const handleRun = async () => {
    setError(null);
    setResult(null);
    if (!fromId || !toId || fromId === toId) {
      setError('Pick two different years.');
      return;
    }
    try {
      const inserted = await clone.mutateAsync({ fromYearId: fromId, toYearId: toId });
      setResult(inserted);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Clone streams to another year">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">From year</span>
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            className="rounded-md border px-2 py-1.5"
          >
            <option value="">—</option>
            {(years.data ?? []).map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">To year</span>
          <select
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className="rounded-md border px-2 py-1.5"
          >
            <option value="">—</option>
            {(years.data ?? []).map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
        </label>
        {error ? <p className="text-sm">{error}</p> : null}
        {result !== null ? (
          <p className="text-sm">Inserted {result} new stream{result === 1 ? '' : 's'}.</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm">
            Close
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={clone.isPending}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            {clone.isPending ? 'Cloning…' : 'Clone'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default function StreamsPage() {
  const isDesktop = useIsDesktop();
  const years = useYears();
  const grades = useGrades();
  const [yearId, setYearId] = useState<string>('');
  const [gradeId, setGradeId] = useState<string>('');
  const [activeOnly, setActiveOnly] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showClone, setShowClone] = useState(false);

  const create = useCreateStream();

  const streams = useStreams({
    year_id: yearId || null,
    grade_id: gradeId || null,
    active: activeOnly,
  });

  useKeyboardShortcuts({
    n: () => setShowCreate(true),
    c: () => setShowClone(true),
  });

  const currentYear = useMemo(() => {
    const list = years.data ?? [];
    return list.find((y) => y.is_current) ?? list[0] ?? null;
  }, [years.data]);

  const effectiveYearId = yearId || currentYear?.id || '';
  const effectiveYear = (years.data ?? []).find((y) => y.id === effectiveYearId);
  const yearLocked = !!effectiveYear?.locked_at;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Streams</h1>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.stream.manage">
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              disabled={!effectiveYearId}
              className="rounded-md border px-3 py-1.5 text-sm font-medium"
            >
              New stream <span className="opacity-60">(n)</span>
            </button>
          </Can>
          <Can permission="academic.stream.manage">
            <button
              type="button"
              onClick={() => setShowClone(true)}
              className="rounded-md border px-3 py-1.5 text-sm"
            >
              Clone <span className="opacity-60">(c)</span>
            </button>
          </Can>
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs opacity-70">Year</span>
          <select
            value={effectiveYearId}
            onChange={(e) => setYearId(e.target.value)}
            className="rounded-md border px-2 py-1.5"
          >
            {(years.data ?? []).map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}{y.is_current ? ' · current' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs opacity-70">Grade</span>
          <select
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
            className="rounded-md border px-2 py-1.5"
          >
            <option value="">All grades</option>
            {(grades.data ?? []).map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => setActiveOnly(e.target.checked)}
          />
          <span>Active only</span>
        </label>
      </div>

      {streams.isLoading ? <p className="text-sm opacity-70">Loading…</p> : null}
      {streams.error ? <p className="text-sm">Failed to load streams.</p> : null}

      {streams.data && isDesktop ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Name</th>
              <th>Grade</th>
              <th>Class teacher</th>
              <th>Capacity</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {streams.data.map((s) => (
              <tr key={s.id} className="border-b">
                <td className="py-2">
                  <Link to={`/academic/streams/${s.id}`} className="underline">
                    {s.name}
                  </Link>
                </td>
                <td>{s.grade_name}</td>
                <td className="text-xs">{s.class_teacher_name ?? '—'}</td>
                <td>{s.capacity ?? '—'}</td>
                <td className="text-xs">{s.is_active ? 'active' : 'inactive'}</td>
              </tr>
            ))}
            {streams.data.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center opacity-70">
                  No streams for this year/filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      ) : null}

      {streams.data && !isDesktop ? (
        <ul className="flex flex-col gap-2">
          {streams.data.map((s) => (
            <li key={s.id} className="rounded-md border p-3">
              <Link to={`/academic/streams/${s.id}`} className="font-medium underline">
                {s.name}
              </Link>
              <div className="mt-1 text-xs opacity-70">
                {s.grade_name} · {s.class_teacher_name ?? 'no class teacher'} · {s.capacity ?? 'no'} capacity
              </div>
              <div className="mt-1 text-xs">
                {s.is_active ? 'active' : 'inactive'}
              </div>
            </li>
          ))}
          {streams.data.length === 0 ? (
            <li className="rounded-md border p-6 text-center opacity-70">
              No streams for this year/filter.
            </li>
          ) : null}
        </ul>
      ) : null}

      <StreamFormDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSubmit={async (values) => {
          await create.mutateAsync({
            year_id: values.year_id,
            grade_id: values.grade_id,
            name: values.name,
            capacity: values.capacity,
            class_teacher_id: values.class_teacher_id,
          });
        }}
        yearId={effectiveYearId}
        yearLocked={yearLocked}
        mode="create"
      />
      <CloneDialog open={showClone} onClose={() => setShowClone(false)} />
    </div>
  );
}