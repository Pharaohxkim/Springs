import { useState } from 'react';
import { CaretRight, FileText, SealCheck } from '@phosphor-icons/react';
import {
  Button, StampBadge, Skeleton, EmptyState, RuledRule, cn,
} from '@/foundation/design';
import { useVersions, useVersionSnapshot } from '../../hooks';
import type { ExamDetail, ExamVersionSummary } from '../../types';

export function ExamVersionsTab({ examId, exam }: { examId: string; exam: ExamDetail }) {
  const versions = useVersions(examId);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-h4 font-display text-ink">Version history</h2>
        <p className="text-caption text-ink-muted mt-0.5">
          Every publish creates an immutable version. Historical versions preserved for audit.
        </p>
      </div>

      {versions.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-md" />)}
        </div>
      ) : (versions.data ?? []).length === 0 ? (
        <EmptyState
          title="No versions yet"
          description="Versions appear once the exam is published."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {(versions.data ?? []).map((v) => (
            <VersionRow
              key={v.id}
              version={v}
              expanded={expandedId === v.id}
              onToggle={() => setExpandedId(expandedId === v.id ? null : v.id)}
            />
          ))}
        </div>
      )}

      <RuledRule />
      <p className="text-caption text-ink-muted">
        {exam.status === 'published'
          ? 'Reopening the exam creates a new version on next publish. Historical versions remain accessible.'
          : 'Publish the exam to create the first version.'}
      </p>
    </div>
  );
}

function VersionRow({
  version, expanded, onToggle,
}: {
  version: ExamVersionSummary;
  expanded: boolean;
  onToggle: () => void;
}) {
  const snapshot = useVersionSnapshot(expanded ? version.id : undefined);

  return (
    <section className="bg-paper-raised border border-line rounded-md overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 hover:bg-paper-sunk/40 transition-colors duration-fast"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <CaretRight
            size={14}
            weight="bold"
            className={cn('text-ink-muted transition-transform duration-fast', expanded && 'rotate-90')}
          />
          <span className="text-small font-medium text-ink">v{version.version_number}</span>
          {version.is_current ? <StampBadge tone="success">current</StampBadge> : null}
          <span className="text-caption text-ink-muted">
            {new Date(version.published_at).toLocaleString('en-GB', {
              day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
            })}
          </span>
        </div>
        <div className="flex items-center gap-3 text-caption text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <FileText size={12} />
            {version.snapshot_count} snapshots
          </span>
          <span className="inline-flex items-center gap-1">
            <SealCheck size={12} />
            {version.report_card_count} cards
          </span>
        </div>
      </button>
      {expanded ? (
        <div className="border-t border-line p-3">
          {version.published_by_name ? (
            <p className="text-caption text-ink-muted mb-2">Published by {version.published_by_name}</p>
          ) : null}
          {version.notes ? (
            <p className="text-small text-ink mb-3 whitespace-pre-wrap">{version.notes}</p>
          ) : null}
          {snapshot.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : snapshot.data ? (
            <div className="flex flex-col gap-2">
              {snapshot.data.streams.map((s) => {
                const payload = s.payload as {
                  grade_meta?: { student_count?: number; average_total_marks?: number };
                };
                return (
                  <div key={s.stream_id} className="rounded-md border border-line bg-paper p-3 text-small">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink">{s.grade_name} · {s.stream_name}</span>
                      <span className="text-caption text-ink-muted tabular-nums">
                        {payload.grade_meta?.student_count ?? 0} students
                        {payload.grade_meta?.average_total_marks != null
                          ? ` · mean ${payload.grade_meta.average_total_marks}` : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}