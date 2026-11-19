import { Circle } from '@phosphor-icons/react';
import { Button } from '@/foundation/design/primitives/Button';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowsClockwise } from '@phosphor-icons/react';
import { ReadinessBadge } from './ReadinessBadge';
import type { SliceSnapshot } from '../useHealthSnapshot';

export function ReadinessSection({ snapshot }: { snapshot: SliceSnapshot }) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['foundation', 'health-snapshot'] });
  };

  const Custom = snapshot.slice.component;

  return (
    <section className="border border-line rounded-md bg-paper-raised mb-4">
      <header className="px-5 py-3 border-b border-line flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <span className="text-micro tabular text-ink-faint">
            {String(snapshot.slice.order).padStart(2, '0')}
          </span>
          <h3 className="font-display text-h4 text-ink">{snapshot.slice.label}</h3>
          <ReadinessBadge state={snapshot.overall} />
        </div>
        <Button variant="ghost" size="sm" onClick={refresh}>
          <ArrowsClockwise size={12} weight="regular" />
          Refresh
        </Button>
      </header>

      {Custom && (
        <div className="px-5 py-4 border-b border-line">
          <Custom />
        </div>
      )}

      {snapshot.actions.length > 0 && (
        <div className="px-5 py-3">
          <div className="flex flex-col divide-y divide-line">
            {snapshot.actions.map(({ action, result }) => (
              <div
                key={action.id}
                className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-small text-ink">{action.label}</p>
                  {result.message && (
                    <p className="text-caption text-ink-muted mt-0.5">{result.message}</p>
                  )}
                </div>
                <ReadinessBadge state={result.state} />
              </div>
            ))}
          </div>
        </div>
      )}

      {!Custom && snapshot.actions.length === 0 && (
        <div className="px-5 py-4 text-small text-ink-muted">
          This domain registered no readiness checks.
        </div>
      )}
    </section>
  );
}