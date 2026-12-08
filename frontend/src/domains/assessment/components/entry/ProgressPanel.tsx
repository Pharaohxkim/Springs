import { ArrowClockwise, FloppyDisk } from '@phosphor-icons/react';
import { Button, Separator, cn } from '@/foundation/design';
import type { EntryData } from '../../types';

export interface ProgressPanelProps {
  data: EntryData;
  dirtyCount: number;
  saving: boolean;
  lastSavedAt: Date | null;
  online: boolean;
  onSubmitClick: () => void;
  onForceSave: () => void;
  onRefresh: () => void;
}

function fmt(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short',
    hour: '2-digit', minute: '2-digit',
  });
}

export function ProgressPanel({
  data,
  dirtyCount,
  saving,
  lastSavedAt,
  online,
  onSubmitClick,
  onForceSave,
  onRefresh,
}: ProgressPanelProps) {
  const { stats } = data;
  const pct = stats.total > 0 ? Math.round(((stats.entered + stats.absent) / stats.total) * 100) : 0;
  const canSubmit = data.can_submit && stats.missing === 0 && dirtyCount === 0 && online;
  const submitDisabledReason =
    !data.can_submit
      ? 'You cannot submit this entry'
      : stats.missing > 0
        ? `${stats.missing} student(s) missing marks or absence`
        : dirtyCount > 0
          ? `${dirtyCount} unsaved change(s)`
          : !online
            ? 'Connect to submit'
            : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-paper-raised border border-line rounded-md p-4">
        <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-2">
          Progress
        </div>
        <div className="flex items-baseline gap-1.5 mb-2">
          <span className="text-h2 font-display tabular-nums text-ink">
            {stats.entered + stats.absent}
          </span>
          <span className="text-small text-ink-muted">/ {stats.total}</span>
          <span className="ml-auto text-small text-ink-muted tabular-nums">{pct}%</span>
        </div>
        <div className="h-2 w-full rounded-pill bg-paper-sunk overflow-hidden">
          <div
            className={cn(
              'h-full transition-all duration-300',
              stats.missing > 0 ? 'bg-petrol' : 'bg-state-ok',
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="grid grid-cols-3 gap-2 mt-3 text-caption">
          <div>
            <div className="text-ink-muted">Entered</div>
            <div className="text-ink tabular-nums font-medium">{stats.entered}</div>
          </div>
          <div>
            <div className="text-ink-muted">Absent</div>
            <div className="text-ink tabular-nums font-medium">{stats.absent}</div>
          </div>
          <div>
            <div className="text-ink-muted">Missing</div>
            <div className={cn('tabular-nums font-medium', stats.missing > 0 ? 'text-state-warn' : 'text-ink')}>
              {stats.missing}
            </div>
          </div>
        </div>
        {stats.entered > 0 && stats.mean != null ? (
          <>
            <Separator className="my-3" />
            <div className="grid grid-cols-3 gap-2 text-caption">
              <div>
                <div className="text-ink-muted">Mean</div>
                <div className="text-ink tabular-nums">{stats.mean}</div>
              </div>
              <div>
                <div className="text-ink-muted">High</div>
                <div className="text-ink tabular-nums">{stats.high ?? '—'}</div>
              </div>
              <div>
                <div className="text-ink-muted">Low</div>
                <div className="text-ink tabular-nums">{stats.low ?? '—'}</div>
              </div>
            </div>
          </>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          size="md"
          onClick={onSubmitClick}
          disabled={!canSubmit}
          title={submitDisabledReason ?? undefined}
        >
          Submit for review
        </Button>
        {submitDisabledReason ? (
          <p className="text-caption text-ink-muted text-center">{submitDisabledReason}</p>
        ) : null}
      </div>

      <div className="bg-paper-raised border border-line rounded-md p-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={onForceSave}
          disabled={dirtyCount === 0 || saving}
          className="flex items-center gap-2 text-caption text-ink-muted hover:text-ink disabled:opacity-40"
        >
          <FloppyDisk size={12} weight="bold" />
          {saving
            ? 'Saving…'
            : dirtyCount > 0
              ? `Save ${dirtyCount} change${dirtyCount === 1 ? '' : 's'}`
              : lastSavedAt
                ? `Saved ${lastSavedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                : 'All saved'}
        </button>
        <button
          type="button"
          onClick={onRefresh}
          className="flex items-center gap-2 text-caption text-ink-muted hover:text-ink"
        >
          <ArrowClockwise size={12} weight="bold" />
          Refresh
        </button>
        {data.last_marked_at ? (
          <div className="text-caption text-ink-muted mt-1">
            Last marked {fmt(data.last_marked_at)}
          </div>
        ) : null}
        {!online ? (
          <div className="text-caption text-state-warn mt-1">
            You're offline. Changes save when you reconnect.
          </div>
        ) : null}
      </div>
    </div>
  );
}