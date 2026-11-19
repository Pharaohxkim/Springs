import { Can } from '@/foundation/permissions';
import { useGrades, useToggleGrade } from '../hooks';

export default function GradesPage() {
  const { data, isLoading, error } = useGrades();
  const toggle = useToggleGrade();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header>
        <h1 className="text-xl font-semibold">Grade ladder</h1>
        <p className="mt-1 text-sm opacity-70">
          Seeded from the CBC structure. Admin can toggle a grade to allow or disallow new streams.
          Grades cannot be added or deleted.
        </p>
      </header>

      {isLoading ? <p className="text-sm opacity-70">Loading…</p> : null}
      {error ? <p className="text-sm">Failed to load grades.</p> : null}

      {data ? (
        <ol className="flex flex-col gap-2">
          {data.map((g) => (
            <li
              key={g.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
            >
              <div>
                <span className="font-medium">{g.name}</span>
                <span className="ml-2 text-xs opacity-60">#{g.sequence}</span>
                <span className="ml-2 text-xs opacity-70">
                  {g.stream_count} stream{g.stream_count === 1 ? '' : 's'}
                </span>
              </div>
              <Can permission="academic.stream.manage">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={g.is_active}
                    onChange={(e) => toggle.mutate({ gradeId: g.id, isActive: e.target.checked })}
                  />
                  <span>Active</span>
                </label>
              </Can>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}