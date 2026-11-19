// the years page
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import { useYears, useCreateYear, useSetCurrentYear } from '../hooks';
import { Dialog } from '../components/Dialog';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { YearBadge } from '../components/Badges';
import { suggestYearName } from '../constants';

function NewYearDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateYear();
  const [name, setName] = useState(suggestYearName());
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [autoTerms, setAutoTerms] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!name.trim() || !startDate || !endDate) {
      setError('Name and dates are required.');
      return;
    }
    try {
      await create.mutateAsync({
        name: name.trim(),
        start_date: startDate,
        end_date: endDate,
        auto_terms: autoTerms,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="New academic year">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border px-2 py-1.5"
            placeholder="Academic Year 2026"
          />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-md border px-2 py-1.5"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">End date</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-md border px-2 py-1.5"
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={autoTerms}
            onChange={(e) => setAutoTerms(e.target.checked)}
          />
          <span>Auto-create First, Second, Third Term</span>
        </label>
        {error ? <p className="text-sm">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={create.isPending}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            {create.isPending ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default function YearsPage() {
  const nav = useNavigate();
  const isDesktop = useIsDesktop();
  const { data, isLoading, error } = useYears();
  const setCurrent = useSetCurrentYear();
  const [showNew, setShowNew] = useState(false);

  useKeyboardShortcuts({
    n: () => setShowNew(true),
  });

  const years = data ?? [];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Academic years</h1>
        <Can permission="academic.year.manage">
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            New year <span className="opacity-60">(n)</span>
          </button>
        </Can>
      </header>

      {isLoading ? <p className="text-sm opacity-70">Loading…</p> : null}
      {error ? <p className="text-sm">Failed to load years.</p> : null}

      {!isLoading && !error && isDesktop ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Name</th>
              <th>Dates</th>
              <th>Terms</th>
              <th>Streams</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.id} className="border-b">
                <td className="py-2">
                  <Link to={`/academic/years/${y.id}`} className="underline">
                    {y.name}
                  </Link>
                </td>
                <td className="text-xs">
                  {y.start_date} – {y.end_date}
                </td>
                <td>{y.term_count}</td>
                <td>{y.stream_count}</td>
                <td className="space-x-1">
                  <YearBadge year={y} />
                </td>
                <td className="text-right">
                  <Can permission="academic.year.manage">
                    {!y.is_current ? (
                      <button
                        type="button"
                        onClick={() => setCurrent.mutate(y.id)}
                        className="rounded-md border px-2 py-0.5 text-xs"
                      >
                        Set current
                      </button>
                    ) : null}
                  </Can>
                </td>
              </tr>
            ))}
            {years.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center opacity-70">
                  No years yet. Create one to begin.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      ) : null}

      {!isLoading && !error && !isDesktop ? (
        <ul className="flex flex-col gap-2">
          {years.map((y) => (
            <li key={y.id} className="rounded-md border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link to={`/academic/years/${y.id}`} className="font-medium underline">
                    {y.name}
                  </Link>
                  <div className="mt-1 text-xs opacity-70">
                    {y.start_date} – {y.end_date}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <YearBadge year={y} />
                    <span className="opacity-70">
                      {y.term_count} term{y.term_count === 1 ? '' : 's'} ·{' '}
                      {y.stream_count} stream{y.stream_count === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
                <Can permission="academic.year.manage">
                  {!y.is_current ? (
                    <button
                      type="button"
                      onClick={() => setCurrent.mutate(y.id)}
                      className="rounded-md border px-2 py-0.5 text-xs"
                    >
                      Set current
                    </button>
                  ) : null}
                </Can>
              </div>
            </li>
          ))}
          {years.length === 0 ? (
            <li className="rounded-md border p-6 text-center opacity-70">
              No years yet. Create one to begin.
            </li>
          ) : null}
        </ul>
      ) : null}

      <NewYearDialog
        open={showNew}
        onClose={() => {
          setShowNew(false);
          nav('/academic/years');
        }}
      />
    </div>
  );
}