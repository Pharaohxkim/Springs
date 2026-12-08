import { CheckCircle, Warning, XCircle } from '@phosphor-icons/react';
import type { ReadinessCheck } from '../types';

export function ReadinessCheckList({ checks }: { checks: ReadinessCheck[] }) {
  if (checks.length === 0) {
    return <p className="text-small text-ink-muted">No readiness checks configured.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {checks.map((c) => {
        const Icon = c.ok ? CheckCircle : c.severity === 'blocking' ? XCircle : Warning;
        const tone = c.ok ? 'text-state-ok' : c.severity === 'blocking' ? 'text-state-danger' : 'text-state-warn';
        const bg = c.ok
          ? 'bg-paper'
          : c.severity === 'blocking'
            ? 'bg-state-danger/5'
            : 'bg-state-warn/5';
        return (
          <li key={c.code} className={`flex items-start gap-3 rounded-md border border-line ${bg} p-3`}>
            <Icon size={16} weight="fill" className={`${tone} shrink-0 mt-0.5`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-small font-medium text-ink">{c.label}</span>
                <span className={`text-caption ${tone} font-medium`}>
                  {c.severity === 'blocking' ? 'blocking' : 'warning'}
                </span>
              </div>
              <p className="text-caption text-ink-muted mt-0.5">{c.message}</p>
              {c.description ? (
                <p className="text-caption text-ink-muted mt-0.5 opacity-80">{c.description}</p>
              ) : null}
              {!c.ok && c.details && Array.isArray((c.details as { missing?: unknown }).missing) ? (
                <ul className="mt-1.5 flex flex-col gap-0.5 text-caption text-ink-muted">
                  {(c.details as { missing: { stream_name: string; grade_name?: string }[] }).missing.slice(0, 5).map((m, i) => (
                    <li key={i}>· {m.grade_name ? `${m.grade_name} · ${m.stream_name}` : m.stream_name}</li>
                  ))}
                  {(c.details as { missing: unknown[] }).missing.length > 5 ? (
                    <li className="opacity-60">…and {(c.details as { missing: unknown[] }).missing.length - 5} more</li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}