// academic year detail page -> details on a particular academic year
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import {
  useYear,
  useUpdateYear,
  useSetCurrentYear,
  useLockYear,
  useUnlockYear,
} from '../hooks';
import { TermBadge } from '../components/Badges';

export default function YearDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useYear(id);
  const update = useUpdateYear();
  const setCurrent = useSetCurrentYear();
  const lock = useLockYear();
  const unlock = useUnlockYear();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (data) {
      setName(data.name);
      setStartDate(data.start_date);
      setEndDate(data.end_date);
      setNotes(data.notes ?? '');
      setEditing(false);
    }
  }, [data?.id]);

  if (isLoading) return <div className="p-6 text-sm opacity-70">Loading…</div>;
  if (error || !data) return <div className="p-6 text-sm">Year not found.</div>;

  const save = async () => {
    await update.mutateAsync({
      yearId: data.id,
      patch: { name, start_date: startDate, end_date: endDate, notes: notes || null },
    });
    setEditing(false);
    refetch();
  };

  const isLocked = !!data.locked_at;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{data.name}</h1>
          <div className="mt-1 text-sm opacity-70">
            {data.start_date} – {data.end_date}
          </div>
          <div className="mt-1 text-xs">
            {data.is_current ? 'Current year' : 'Not current'}
            {isLocked ? ' · locked' : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="academic.year.manage">
            {!data.is_current ? (
              <button
                type="button"
                onClick={() => setCurrent.mutate(data.id)}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Set current
              </button>
            ) : null}
          </Can>
          <Can permission="academic.year.manage">
            {isLocked ? (
              <button
                type="button"
                onClick={() => unlock.mutate(data.id)}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Unlock
              </button>
            ) : (
              <button
                type="button"
                onClick={() => lock.mutate(data.id)}
                className="rounded-md border px-3 py-1.5 text-sm"
              >
                Lock
              </button>
            )}
          </Can>
          <Can permission="academic.year.manage">
            <button
              type="button"
              onClick={() => setEditing((e) => !e)}
              className="rounded-md border px-3 py-1.5 text-sm"
            >
              {editing ? 'Cancel edit' : 'Edit'}
            </button>
          </Can>
        </div>
      </header>

      {editing ? (
        <section className="flex flex-col gap-3 rounded-md border p-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border px-2 py-1.5"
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
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="rounded-md border px-2 py-1.5"
            />
          </label>
          <button
            type="button"
            onClick={save}
            disabled={update.isPending}
            className="self-end rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            {update.isPending ? 'Saving…' : 'Save'}
          </button>
        </section>
      ) : null}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Terms</h2>
          <Link
            to={`/academic/years/${data.id}/terms`}
            className="text-xs underline opacity-70"
          >
            manage terms
          </Link>
        </div>
        <ul className="flex flex-col gap-2">
          {data.terms.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
              <div>
                <Link to={`/academic/terms/${t.id}`} className="font-medium underline">
                  {t.name}
                </Link>
                <div className="mt-1 text-xs opacity-70">
                  {t.start_date} – {t.end_date}
                </div>
              </div>
              <TermBadge term={t} />
            </li>
          ))}
          {data.terms.length === 0 ? (
            <li className="rounded-md border p-3 text-sm opacity-70">No terms.</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}