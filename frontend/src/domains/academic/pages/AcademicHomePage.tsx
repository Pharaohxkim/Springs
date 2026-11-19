// the acadmic home page
import { Link } from 'react-router-dom';
import { Can } from '@/foundation/permissions';
import {
  useCurrentAcademicContext,
  useYears,
  useStreams,
  useGrades,
} from '../hooks';
import { CurrentStateIndicator } from '../components/Badges';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useNavigate } from 'react-router-dom';

export default function AcademicHomePage() {
  const nav = useNavigate();
  const current = useCurrentAcademicContext();
  const years = useYears();
  const streams = useStreams({ year_id: current.year?.id ?? null, active: true });
  const grades = useGrades();

  useKeyboardShortcuts({
    n: () => nav('/academic/years'),
    s: () => nav('/academic/streams'),
    c: () => nav('/academic/calendar'),
  });

  const setupSteps = [
    {
      done: !!current.year,
      label: 'Create an academic year',
      link: '/academic/years',
    },
    {
      done: !!current.term,
      label: 'Set the current term',
      link: current.year ? `/academic/years/${current.year.id}` : '/academic/years',
    },
    {
      done: (streams.data?.length ?? 0) > 0,
      label: 'Create streams',
      link: '/academic/streams',
    },
  ];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Academic</h1>
          <div className="mt-1">
            {current.year && current.term ? (
              <CurrentStateIndicator context={{ year: current.year, term: current.term }} />
            ) : (
              <span className="text-sm opacity-70">
                {current.year ? 'No current term set.' : 'No current academic year set.'}
              </span>
            )}
          </div>
        </div>
        <nav className="flex flex-wrap gap-2 text-sm">
          <Link to="/academic/years" className="rounded-md border px-3 py-1.5">
            Years & terms
          </Link>
          <Link to="/academic/streams" className="rounded-md border px-3 py-1.5">
            Streams
          </Link>
          <Link to="/academic/calendar" className="rounded-md border px-3 py-1.5">
            Calendar
          </Link>
          <Link to="/academic/grades" className="rounded-md border px-3 py-1.5">
            Grades
          </Link>
          <Link to="/academic/event-types" className="rounded-md border px-3 py-1.5">
            Event types
          </Link>
        </nav>
      </header>

      {setupSteps.some((s) => !s.done) ? (
        <section className="rounded-md border p-4">
          <h2 className="mb-2 text-sm font-semibold">Setup checklist</h2>
          <ol className="flex flex-col gap-2 text-sm">
            {setupSteps.map((step, i) => (
              <li key={step.label} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full border text-xs"
                >
                  {step.done ? '✓' : i + 1}
                </span>
                <Link to={step.link} className="underline">
                  {step.label}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-md border p-4">
          <div className="text-xs opacity-70">Years</div>
          <div className="mt-1 text-2xl font-semibold">{years.data?.length ?? 0}</div>
        </div>
        <div className="rounded-md border p-4">
          <div className="text-xs opacity-70">Active streams (current year)</div>
          <div className="mt-1 text-2xl font-semibold">{streams.data?.length ?? 0}</div>
        </div>
        <div className="rounded-md border p-4">
          <div className="text-xs opacity-70">Grades active</div>
          <div className="mt-1 text-2xl font-semibold">
            {(grades.data ?? []).filter((g) => g.is_active).length}
          </div>
        </div>
      </section>

      <p className="text-xs opacity-60">
        Shortcuts: <kbd className="rounded-md border px-1">n</kbd> years ·{' '}
        <kbd className="rounded-md border px-1">s</kbd> streams ·{' '}
        <kbd className="rounded-md border px-1">c</kbd> calendar
      </p>
    </div>
  );
}