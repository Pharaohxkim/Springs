import type { ReadinessCheckResult } from '../types';

export function ReadinessCheckList({ checks }: { checks: ReadinessCheckResult[] }) {
  if (checks.length === 0) {
    return <div className="text-sm opacity-70">No readiness checks configured.</div>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {checks.map((check) => (
        <li
          key={check.code}
          className="flex items-start gap-3 rounded-md border p-3"
          data-status={check.ok ? 'ok' : 'fail'}
          data-severity={check.severity}
        >
          <span
            aria-hidden
            className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border text-xs font-bold"
          >
            {check.ok ? '✓' : '!'}
          </span>
          <div className="flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm font-medium">{check.label}</span>
              <span className="rounded-md border px-1.5 py-0.5 text-xs opacity-70">
                {check.severity}
              </span>
            </div>
            <p className="mt-1 text-xs opacity-70">{check.message}</p>
            {check.description ? (
              <p className="mt-1 text-xs opacity-60">{check.description}</p>
            ) : null}
            {!check.ok && check.details && Array.isArray((check.details as { missing?: unknown }).missing) ? (
              <ul className="mt-2 flex flex-col gap-0.5 text-xs opacity-80">
                {((check.details as { missing: { stream_id: string; name: string }[] }).missing).map((m) => (
                  <li key={m.stream_id}>· {m.name}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}