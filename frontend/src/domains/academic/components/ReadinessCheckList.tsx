import type { ReadinessCheckResult } from '../types';

export function ReadinessCheckList({ checks }: { checks: ReadinessCheckResult[] }) {
  if (checks.length === 0) {
    return (
      <p className="rounded-sm border border-dashed border-line px-4 py-5 text-center text-small text-ink-muted">
        No readiness checks configured.
      </p>
    );
  }
  return (
    <ul aria-label="Readiness checks" className="flex flex-col gap-2">
      {checks.map((check) => (
        <li
          key={check.code}
          className={`flex items-start gap-3 rounded-md border p-3 ${
            check.ok
              ? 'border-state-ok/30 bg-state-ok/5'
              : check.severity === 'blocking'
                ? 'border-state-danger/30 bg-state-danger/5'
                : 'border-state-warn/30 bg-state-warn/5'
          }`}
          data-status={check.ok ? 'ok' : 'fail'}
          data-severity={check.severity}
        >
          <span
            aria-hidden
            className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
              check.ok
                ? 'border-state-ok text-state-ok'
                : check.severity === 'blocking'
                  ? 'border-state-danger text-state-danger'
                  : 'border-state-warn text-state-warn'
            }`}
          >
            {check.ok ? '✓' : '!'}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-small font-medium text-ink">{check.label}</span>
              <span
                className={`rounded-md border px-1.5 py-0.5 text-micro ${
                  check.severity === 'blocking'
                    ? 'border-state-danger/30 text-state-danger'
                    : 'border-state-warn/30 text-state-warn'
                }`}
              >
                {check.severity}
              </span>
            </div>
            <p className="mt-1 text-caption text-ink-muted">{check.message}</p>
            {check.description ? (
              <p className="mt-1 text-caption text-ink-muted">{check.description}</p>
            ) : null}
            {!check.ok && check.details && Array.isArray((check.details as { missing?: unknown }).missing) ? (
              <ul className="mt-2 flex flex-col gap-0.5 text-caption text-ink">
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