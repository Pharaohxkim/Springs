import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ChatText, Keyboard as KeyboardIcon, ArrowClockwise, Info,
} from '@phosphor-icons/react';
import { Button, Skeleton, EmptyState, useToast, Separator, RuledRule, cn } from '@/foundation/design';
import { PageWrapper, useIsDesktop } from '@/domains/_shared/ui';
import {
  useEntryData,
  useEntryDashboard,
  useSaveMarksBatch,
  useEntrySessionId,
  useOnlineStatus,
} from '../hooks';
import type { EditableRow, MarkEntryGridHandle } from '../components/entry/MarkEntryGrid';
import type { EntryData, EntryStudentMark, SaveMarksPayloadRow } from '../types';
import { MarkEntryGrid } from '../components/entry/MarkEntryGrid';
import { MarkEntryGridMobile } from '../components/entry/MarkEntryGridMobile';
import { ProgressPanel } from '../components/entry/ProgressPanel';
import { WindowBanner } from '../components/entry/WindowBanner';
import { ReturnReasonBanner } from '../components/entry/ReturnReasonBanner';
import { SubjectChips } from '../components/entry/SubjectChips';
import { SubmitConfirmDrawer } from '../components/entry/SubmitConfirmDrawer';
import { KeyboardHelp } from '../components/entry/KeyboardHelp';

function toEditableRows(roster: EntryStudentMark[]): EditableRow[] {
  return roster.map((r) => ({
    ...r,
    _dirty: false,
    _saving: false,
    _error: null,
  }));
}

export default function MarkEntryPage() {
  const { examId, streamId, subjectId } = useParams<{
    examId: string;
    streamId: string;
    subjectId: string;
  }>();
  const nav = useNavigate();
  const isDesktop = useIsDesktop();
  const toast = useToast();
  const sessionId = useEntrySessionId();
  const online = useOnlineStatus();

  const { data, isLoading, error, refetch } = useEntryData(examId, streamId, subjectId);
  const dashboard = useEntryDashboard(examId);
  const saveMarks = useSaveMarksBatch();

  const gridRef = useRef<MarkEntryGridHandle>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [rows, setRows] = useState<EditableRow[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  // Sync local rows from server data on load / refetch
  useEffect(() => {
    if (data) {
      setRows(toEditableRows(data.roster));
    }
  }, [data]);

  const dirtyRows = useMemo(() => rows.filter((r) => r._dirty), [rows]);

  const onChangeRow = useCallback(
    (studentId: string, patch: Partial<EditableRow>) => {
      setRows((prev) =>
        prev.map((r) => (r.student_id === studentId ? { ...r, ...patch } : r)),
      );
    },
    [],
  );

  const flushDirty = useCallback(() => {
    if (!data || dirtyRows.length === 0 || saveMarks.isPending) return;

    const payload: SaveMarksPayloadRow[] = dirtyRows.map((r) => ({
      student_id: r.student_id,
      raw_marks: r.is_absent ? null : r.raw_marks,
      sections: r.is_absent ? [] : r.sections,
      is_absent: r.is_absent,
      subject_comment: r.subject_comment,
    }));

    // Optimistic mark as saving
    setRows((prev) =>
      prev.map((r) =>
        r._dirty ? { ...r, _saving: true, _error: null } : r,
      ),
    );

    saveMarks.mutate(
      {
        examId: data.exam.id,
        streamId: data.stream.id,
        subjectId: data.subject.id,
        sessionId,
        marks: payload,
      },
      {
        onSuccess: (res) => {
          // Apply server-computed values per student
          const updates = new Map(res.updated_marks.map((m) => [m.student_id, m]));
          setRows((prev) =>
            prev.map((r) => {
              const u = updates.get(r.student_id);
              if (!u) {
                return r._saving ? { ...r, _saving: false } : r;
              }
              return {
                ...r,
                mark_id: u.mark_id,
                raw_marks: u.raw_marks,
                sections: u.sections.length > 0 ? u.sections : r.sections,
                total_marks: u.total_marks,
                percentage: u.percentage,
                grade: u.grade,
                points: u.points,
                is_absent: u.is_absent,
                has_mark: true,
                _dirty: false,
                _saving: false,
                _error: null,
              };
            }),
          );
          if (res.rejected.length > 0) {
            const rejectedMap = new Map(res.rejected.map((x) => [x.student_id, x.error]));
            setRows((prev) =>
              prev.map((r) => {
                const err = rejectedMap.get(r.student_id);
                return err ? { ...r, _dirty: false, _saving: false, _error: err } : r;
              }),
            );
            toast.error(
              `${res.rejected.length} row(s) rejected`,
              res.rejected[0]?.error ?? '',
            );
          }
          setLastSavedAt(new Date());
          void refetch();
        },
        onError: (err) => {
          setRows((prev) =>
            prev.map((r) =>
              r._saving ? { ...r, _saving: false, _error: err.message } : r,
            ),
          );
          toast.error('Save failed', err.message);
        },
      },
    );
  }, [data, dirtyRows, saveMarks, sessionId, refetch, toast]);

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      flushDirty();
    }, 2000);
  }, [flushDirty]);

  // Trigger debounce when dirty rows change
  useEffect(() => {
    if (dirtyRows.length > 0) {
      scheduleSave();
    }
  }, [dirtyRows.length, scheduleSave]);

  // Cleanup on unmount — flush once
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushDirty();
        return;
      }
      if (e.key === '?') {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
        e.preventDefault();
        setShowHelp((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushDirty]);

  if (isLoading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-8 w-64 mb-4" />
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          <Skeleton className="h-96 w-full rounded-md" />
          <Skeleton className="h-64 w-full rounded-md" />
        </div>
      </PageWrapper>
    );
  }

  if (error || !data) {
    return (
      <PageWrapper size="full">
        <EmptyState
          title="Entry not accessible"
          description={error?.message ?? 'You may not have access to this entry.'}
          action={<Button variant="secondary" onClick={() => nav('/assessment/entry')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const dirtyCount = dirtyRows.length;

  return (
    <PageWrapper size="full">
      <div className="flex items-center gap-2 mb-1 text-caption text-ink-muted">
        <Link to="/assessment" className="hover:text-ink">Assessment</Link>
        <span>/</span>
        <Link to="/assessment/entry" className="hover:text-ink">Entry</Link>
        <span>/</span>
        <span className="text-ink">{data.exam.name}</span>
        <span>/</span>
        <span className="text-ink">{data.stream.name}</span>
      </div>

      <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <h1 className="text-h2 font-display text-ink">
            <span
              className="inline-block h-3 w-3 rounded-sm mr-2 align-middle"
              style={{ backgroundColor: data.subject.color }}
              aria-hidden
            />
            {data.subject.name}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-small text-ink-muted flex-wrap">
            <span>{data.stream.grade_name} · {data.stream.name}</span>
            <span>·</span>
            <span>{data.exam.name}</span>
            {data.subject.has_sections ? (
              <span className="text-caption text-ink-muted">
                · {data.subject.sections.length} sections · total {data.subject.total_max_marks} marks
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => nav('/assessment/entry')}>
            <ArrowLeft size={14} weight="bold" />
            Back
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowComments((v) => !v)}
            title="Toggle comment column"
          >
            <ChatText size={14} weight="bold" />
            {showComments ? 'Hide comments' : 'Comments'}
          </Button>
          {isDesktop ? (
            <Button variant="ghost" size="sm" onClick={() => setShowHelp(true)}>
              <KeyboardIcon size={14} weight="bold" />
              ?
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mb-3">
        <SubjectChips
          entries={dashboard.data ?? []}
          currentSubjectId={data.subject.id}
          examId={data.exam.id}
          streamId={data.stream.id}
        />
      </div>

      <div className="flex flex-col gap-3 mb-4">
        <ReturnReasonBanner data={data} />
        <WindowBanner data={data} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="min-w-0">
          {isDesktop ? (
            <MarkEntryGrid
              ref={gridRef}
              data={data}
              rows={rows}
              showComments={showComments}
              onChangeRow={onChangeRow}
              onCommit={flushDirty}
              canEdit={data.can_edit}
            />
          ) : (
            <MarkEntryGridMobile
              data={data}
              rows={rows}
              showComments={showComments}
              onChangeRow={onChangeRow}
              onCommit={flushDirty}
              canEdit={data.can_edit}
            />
          )}

          {isDesktop ? (
            <div className="mt-3 text-caption text-ink-muted flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Info size={11} />
                Press <kbd className="rounded-sm border border-line px-1 font-mono">?</kbd> for shortcuts.
              </span>
              <span>·</span>
              <span>Auto-save every 2s</span>
              <span>·</span>
              <span>Use <kbd className="rounded-sm border border-line px-1 font-mono">Tab</kbd> / <kbd className="rounded-sm border border-line px-1 font-mono">Enter</kbd> to move quickly</span>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-4 h-fit">
          <ProgressPanel
            data={data}
            dirtyCount={dirtyCount}
            saving={saveMarks.isPending}
            lastSavedAt={lastSavedAt}
            online={online}
            onSubmitClick={() => setSubmitOpen(true)}
            onForceSave={flushDirty}
            onRefresh={() => void refetch()}
          />
        </aside>
      </div>

      <RuledRule className="mt-8" />
      <p className="text-caption text-ink-muted mt-4">
        Marks entered here feed the report card generation and analytics. Entry closes on{' '}
        {data.exam.entry_close_at
          ? new Date(data.exam.entry_close_at).toLocaleString('en-GB', {
              day: '2-digit', month: 'short', year: 'numeric',
              hour: '2-digit', minute: '2-digit',
            })
          : '—'}
        .
      </p>

      <SubmitConfirmDrawer
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        data={data}
        onSubmitted={() => void refetch()}
      />
      <KeyboardHelp open={showHelp} onClose={() => setShowHelp(false)} />
    </PageWrapper>
  );
}