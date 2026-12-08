import { Warning } from '@phosphor-icons/react';
import type { EntryData } from '../../types';

function fmt(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function ReturnReasonBanner({ data }: { data: EntryData }) {
  if (data.entry_status !== 'returned') return null;
  return (
    <div className="rounded-md border border-state-warn/40 bg-state-warn/5 p-3 flex items-start gap-2 text-small">
      <Warning size={16} weight="fill" className="text-state-warn shrink-0 mt-0.5" />
      <div className="flex-1">
        <div className="font-medium text-ink">
          Returned for correction
          {data.returned_at ? <span className="text-caption font-normal text-ink-muted"> · {fmt(data.returned_at)}</span> : null}
        </div>
        <p className="text-caption text-ink mt-1 whitespace-pre-wrap">
          {data.return_reason ?? 'No reason recorded.'}
        </p>
        <p className="text-caption text-ink-muted mt-2">
          Correct the marks and resubmit when ready. Previous submission is preserved in the audit log.
        </p>
      </div>
    </div>
  );
}