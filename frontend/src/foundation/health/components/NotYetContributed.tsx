import { Circle } from '@phosphor-icons/react';
import type { ExpectedDomain } from '../types';

export function NotYetContributed({ domain }: { domain: ExpectedDomain }) {
  return (
    <section className="border border-line rounded-md bg-paper-raised mb-4">
      <header className="px-5 py-3 border-b border-line flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <span className="text-micro tabular text-ink-faint">
            {String(domain.number).padStart(2, '0')}
          </span>
          <h3 className="font-display text-h4 text-ink">{domain.label}</h3>
        </div>
        <span className="text-caption text-ink-faint inline-flex items-center gap-1">
          <Circle size={10} weight="fill" className="text-line-strong" />
          Not yet contributed
        </span>
      </header>
      <div className="px-5 py-4 text-small text-ink-muted">
        This domain has not registered a readiness slice yet.
      </div>
    </section>
  );
}