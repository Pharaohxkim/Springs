import { useState } from 'react';
import { CaretRight, ClockCounterClockwise } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Skeleton, cn } from '@/foundation/design';

interface AuditBatch {
  id: string;
  marker_name: string | null;
  session_started_at: string;
  session_ended_at: string | null;
  changed_count: number;
  submitted: boolean;
  changes: Array<{ student_id: string; status: string }>;
}

export interface RegisterAuditPanelProps {
  registerId: string | undefined;
  enabled: boolean;
  canRead: boolean;
}

export function RegisterAuditPanel({ registerId, enabled, canRead }: RegisterAuditPanelProps) {
  const [open, setOpen] = useState(false);
  const query = useQuery<AuditBatch[]>({
    queryKey: ['attendance', 'audit', registerId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('attendance_list_audit', {
        p_register_id: registerId!,
      });
      if (error) throw new Error(error.message);
      return (data ?? []) as AuditBatch[];
    },
    enabled: enabled && canRead && open && !!registerId,
    staleTime: 30_000,
  });

  if (!enabled || !canRead || !registerId) return null;

  return (
    <section className="bg-paper-raised border border-line rounded-md mt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 hover:bg-paper-sunk/40 transition-colors duration-fast"
      >
        <div className="flex items-center gap-2">
          <CaretRight
            size={12}
            weight="bold"
            className={cn('text-ink-muted transition-transform duration-fast', open && 'rotate-90')}
          />
          <ClockCounterClockwise size={14} className="text-ink-muted" />
          <span className="text-small font-medium text-ink">Audit trail</span>
        </div>
        <span className="text-caption text-ink-muted">Admin only</span>
      </button>
      {open ? (
        <div className="border-t border-line p-4">
          {query.isLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (query.data ?? []).length === 0 ? (
            <p className="text-small text-ink-muted">No sessions recorded yet.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {(query.data ?? []).map((b) => (
                <li key={b.id} className="flex items-start gap-3 py-2 border-t border-line first:border-t-0">
                  <span className="text-caption text-ink-muted tabular-nums shrink-0 w-40">
                    {new Date(b.session_started_at).toLocaleString('en-GB', {
                      day: '2-digit', month: 'short',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-small text-ink">
                      {b.marker_name ?? 'Unknown'} — {b.changed_count} change{b.changed_count === 1 ? '' : 's'}
                      {b.submitted ? <span className="text-caption text-state-info ml-2">submitted</span> : null}
                    </div>
                    {b.changes.length > 0 ? (
                      <div className="text-caption text-ink-muted mt-0.5">
                        {b.changes.slice(0, 6).map((c, i) => (
                          <span key={i} className="mr-2">
                            {c.status[0].toUpperCase()}
                          </span>
                        ))}
                        {b.changes.length > 6 ? `+${b.changes.length - 6}` : ''}
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : null}
    </section>
  );
}