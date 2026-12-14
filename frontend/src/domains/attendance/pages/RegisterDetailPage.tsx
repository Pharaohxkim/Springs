import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarBlank, CheckCircle, WarningCircle, ArrowClockwise,
  LockKey, LockOpen, FloppyDisk, Keyboard as KeyboardIcon, Info,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, StampBadge, Skeleton, EmptyState, RuledRule,
  useToast, cn,
} from '@/foundation/design';
import { PageWrapper, useIsDesktop } from '@/domains/_shared/ui';
import {
  useRegister, useOpenRegister, useSaveMarksBatch,
  useSubmitRegister, useReopenRegister,
} from '../hooks';
import { useEntrySession } from '../hooks/useEntrySession';
import { useRegisterShortcuts } from '../hooks/useRegisterShortcuts';
import { RegisterStatusBadge } from '../components/RegisterStatusBadge';
import { RegisterSaveIndicator } from '../components/RegisterSaveIndicator';
import { RegisterRosterDesktop, type LocalRosterRow } from '../components/RegisterRosterDesktop';
import { RegisterRosterMobile } from '../components/RegisterRosterMobile';
import { RegisterSubmitDrawer } from '../components/RegisterSubmitDrawer';
import { RegisterReopenDialog } from '../components/RegisterReopenDialog';
import { RegisterKeyboardHelp } from '../components/RegisterKeyboardHelp';
import { RegisterAuditPanel } from '../components/RegisterAuditPanel';
import type { AttendanceStatus, AttendanceRosterEntry } from '../types';
import { formatDateLong } from '../constants';
import { useCan } from '@/foundation/permissions';

function toLocalRows(roster: AttendanceRosterEntry[]): LocalRosterRow[] {
  return roster.map((r) => ({ ...r, _dirty: false }));
}

export default function RegisterDetailPage() {
  const { streamId, date } = useParams<{ streamId: string; date: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const isDesktop = useIsDesktop();
  const sessionId = useEntrySession();

  const register = useRegister(streamId, date);
  const open = useOpenRegister();
  const saveMarks = useSaveMarksBatch();
  const submit = useSubmitRegister();
  const reopen = useReopenRegister();

  const [rows, setRows] = useState<LocalRosterRow[]>([]);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [hasSaveError, setHasSaveError] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  // Sync rows from server
  useEffect(() => {
    if (register.data) {
      setRows(toLocalRows(register.data.roster));
    }
  }, [register.data?.register?.id, register.data?.roster]);

  const dirty = useMemo(() => rows.filter((r) => r._dirty), [rows]);
  const editable =
    !!register.data?.can_edit &&
    (register.data?.register?.status === 'in_progress' ||
      register.data?.register?.status === 'reopened');

  const flush = useCallback(() => {
    if (!register.data?.register?.id || dirty.length === 0) return;

    setHasSaveError(false);
    const marks = dirty.map((r) => ({
      student_id: r.student_id,
      status: (r.mark_status ?? 'present') as AttendanceStatus,
      reason: r.mark_reason ?? null,
    }));

    saveMarks.mutate(
      { registerId: register.data.register!.id, sessionId, marks },
      {
        onSuccess: (res) => {
          setRows((prev) =>
            prev.map((r) => {
              const rejected = res.rejected.find((x) => x.student_id === r.student_id);
              return r._dirty && !rejected ? { ...r, _dirty: false } : r;
            }),
          );
          setLastSavedAt(new Date());
          void register.refetch();
          if (res.rejected.length > 0) {
            setHasSaveError(true);
            toast.error(
              `${res.rejected.length} row(s) rejected`,
              res.rejected[0]?.error ?? '',
            );
          }
        },
        onError: (err) => {
          setHasSaveError(true);
          toast.error('Save failed', err.message);
        },
      },
    );
  }, [register, dirty, saveMarks, sessionId, toast]);

  // Debounced auto-save
  useEffect(() => {
    if (dirty.length === 0) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => flush(), 2000);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty.length]);

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setRows((prev) =>
      prev.map((r) =>
        r.student_id === studentId
          ? { ...r, mark_status: status, _dirty: true }
          : r,
      ),
    );
  };

  const setReason = (studentId: string, reason: string | null) => {
    setRows((prev) =>
      prev.map((r) =>
        r.student_id === studentId
          ? { ...r, mark_reason: reason, _dirty: true }
          : r,
      ),
    );
  };

  const advance = (status: AttendanceStatus) => {
    const current = rows[focusedIndex];
    if (!current) return;
    setStatus(current.student_id, status);
    setFocusedIndex((i) => Math.min(rows.length - 1, i + 1));
  };

  const navigate = (direction: 'up' | 'down') => {
    setFocusedIndex((i) =>
      direction === 'up' ? Math.max(0, i - 1) : Math.min(rows.length - 1, i + 1),
    );
  };

  useRegisterShortcuts({
    enabled: isDesktop && editable,
    focusedIndex,
    studentIds: rows.map((r) => r.student_id),
    onAction: (action) => {
      switch (action.type) {
        case 'advance':
          advance(action.status);
          break;
        case 'navigate':
          navigate(action.direction);
          break;
        case 'save':
          flush();
          break;
        case 'help':
          setShowHelp((v) => !v);
          break;
        case 'escape':
          setShowHelp(false);
          break;
      }
    },
  });

  const markAllPresent = () => {
    setRows((prev) =>
      prev.map((r) =>
        r.mark_status == null
          ? { ...r, mark_status: 'present' as AttendanceStatus, _dirty: true }
          : r,
      ),
    );
  };

  const handleOpen = () => {
    if (!streamId || !date) return;
    open.mutate(
      { streamId, date },
      {
        onSuccess: () => {
          toast.success('Register opened');
          void register.refetch();
        },
        onError: (err) => toast.error('Could not open', err.message),
      },
    );
  };

  const handleSubmit = () => {
    if (!register.data?.register?.id) return;
    if (dirty.length > 0) {
      toast.error('Unsaved changes', 'Waiting for auto-save…');
      return;
    }
    submit.mutate(register.data.register.id, {
      onSuccess: (res) => {
        toast.success(
          'Register submitted',
          res.absentees_count > 0
            ? `${res.absentees_count} absent today`
            : 'All present',
        );
        setSubmitOpen(false);
        void register.refetch();
      },
      onError: (err) => toast.error('Could not submit', err.message),
    });
  };

  const handleReopen = (reason: string) => {
    if (!register.data?.register?.id) return;
    reopen.mutate(
      { registerId: register.data.register.id, reason },
      {
        onSuccess: () => {
          toast.success('Register reopened');
          setReopenOpen(false);
          void register.refetch();
        },
        onError: (err) => toast.error('Could not reopen', err.message),
      },
    );
  };

  if (register.isLoading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-8 w-64 mb-4" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (register.error || !register.data) {
    return (
      <PageWrapper size="full">
        <EmptyState
          title="Register not accessible"
          description={register.error?.message ?? 'You may not have access to this stream.'}
          action={<Button variant="secondary" onClick={() => nav('/attendance')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const data = register.data;
  const reg = data.register;
  const requireReason = false; // settings flag not surfaced in 5.1; keep false in v1.0
  const { allowed: canAudit } = useCan('attendance.audit.read');

  return (
    <PageWrapper size="full">
      <PageHeader
        title={data.stream.name}
        subtitle={`${formatDateLong(data.date)} · ${data.stream.grade_name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Attendance', to: '/attendance' },
          { label: data.stream.name },
          { label: data.date },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => nav('/attendance')}>
              <ArrowLeft size={14} weight="bold" />
              Back
            </Button>
            <RegisterSaveIndicator
              saving={saveMarks.isPending}
              lastSavedAt={lastSavedAt}
              dirtyCount={dirty.length}
              hasError={hasSaveError}
            />
            {isDesktop && editable ? (
              <Button variant="ghost" size="sm" onClick={() => setShowHelp(true)} title="Keyboard shortcuts">
                <KeyboardIcon size={14} weight="bold" />
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        {reg ? <RegisterStatusBadge status={reg.status} /> : <StampBadge tone="draft">Not opened</StampBadge>}
        {data.is_school_day ? (
          <span className="text-caption text-ink-muted inline-flex items-center gap-1">
            <CheckCircle size={11} weight="fill" className="text-state-ok" />
            School day
          </span>
        ) : (
          <span className="text-caption text-state-warn inline-flex items-center gap-1">
            <WarningCircle size={11} weight="fill" />
            Not a school day
          </span>
        )}
        {data.is_exam_period ? (
          <span className="text-caption text-state-info">Exam period</span>
        ) : null}
        {data.term ? (
          <span className="text-caption text-ink-muted">
            {data.term.name} · Day {data.term.day_number} of {data.term.day_count}
          </span>
        ) : null}
      </div>

      {reg?.status === 'reopened' && reg.reopen_reason ? (
        <div className="rounded-md border border-state-info/40 bg-state-info/5 p-3 mb-4 flex items-start gap-2 text-small">
          <Info size={16} weight="bold" className="text-state-info shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-ink">Reopened for correction</div>
            <p className="text-caption text-ink-muted mt-0.5">{reg.reopen_reason}</p>
          </div>
        </div>
      ) : null}

      {/* Progress bar */}
      <div className="bg-paper-raised border border-line rounded-md p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">Progress</span>
          <span className="text-small tabular-nums text-ink">
            {data.stats.marked} / {data.stats.total}
          </span>
        </div>
        <div className="h-2 w-full rounded-pill bg-paper-sunk overflow-hidden">
          <div
            className={cn(
              'h-full transition-all duration-300',
              data.stats.unmarked > 0 ? 'bg-petrol' : 'bg-state-ok',
            )}
            style={{
              width: `${data.stats.total > 0 ? Math.round((data.stats.marked / data.stats.total) * 100) : 0}%`,
            }}
          />
        </div>
        <div className="grid grid-cols-4 gap-2 mt-3 text-caption">
          <div>
            <div className="text-ink-muted">Present</div>
            <div className="text-state-ok tabular-nums font-medium">{data.stats.present}</div>
          </div>
          <div>
            <div className="text-ink-muted">Absent</div>
            <div className="text-state-danger tabular-nums font-medium">{data.stats.absent}</div>
          </div>
          <div>
            <div className="text-ink-muted">Late</div>
            <div className="text-state-warn tabular-nums font-medium">{data.stats.late}</div>
          </div>
          <div>
            <div className="text-ink-muted">Unmarked</div>
            <div className={cn('tabular-nums font-medium', data.stats.unmarked > 0 ? 'text-state-warn' : 'text-ink-muted')}>
              {data.stats.unmarked}
            </div>
          </div>
        </div>
      </div>

      {/* Action bar */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {!reg && data.can_open ? (
          <Button variant="primary" size="md" onClick={handleOpen} loading={open.isPending}>
            <CalendarBlank size={14} weight="bold" />
            Open register for {formatDateLong(data.date)}
          </Button>
        ) : null}

        {reg && editable ? (
          <>
            <Button variant="secondary" size="md" onClick={markAllPresent}>
              Mark all present
            </Button>
            {dirty.length > 0 ? (
              <Button variant="secondary" size="md" onClick={flush} loading={saveMarks.isPending}>
                <FloppyDisk size={14} weight="bold" />
                Save {dirty.length}
              </Button>
            ) : null}
            <Button
              variant="primary"
              size="md"
              onClick={() => setSubmitOpen(true)}
              disabled={!data.can_submit || dirty.length > 0}
            >
              <LockKey size={14} weight="bold" />
              Submit for lock
            </Button>
          </>
        ) : null}

        {reg?.status === 'submitted' && data.can_reopen ? (
          <Button
            variant="secondary"
            size="md"
            onClick={() => setReopenOpen(true)}
          >
            <LockOpen size={14} weight="bold" />
            Reopen
          </Button>
        ) : null}

        <button
          type="button"
          onClick={() => void register.refetch()}
          className="ml-auto text-caption text-ink-muted hover:text-ink inline-flex items-center gap-1"
        >
          <ArrowClockwise size={12} weight="bold" />
          Refresh
        </button>
      </div>

      {/* Roster */}
      {isDesktop ? (
        <RegisterRosterDesktop
          rows={rows}
          editable={!!editable}
          focusedIndex={focusedIndex}
          onFocus={setFocusedIndex}
          onSetStatus={setStatus}
          onReasonChange={setReason}
          onFlush={flush}
          requireReason={requireReason}
        />
      ) : (
        <RegisterRosterMobile
          rows={rows}
          editable={!!editable}
          onSetStatus={setStatus}
          onReasonChange={setReason}
          onFlush={flush}
          requireReason={requireReason}
        />
      )}

      {/* Audit panel (admins only) */}
      <RegisterAuditPanel registerId={reg?.id} enabled={true} />

      <RuledRule className="mt-6" />
      <p className="text-caption text-ink-muted mt-4">
        {isDesktop ? (
          <>
            Shortcuts:{' '}
            <kbd className="rounded-sm border border-line px-1 font-mono">P</kbd> present ·{' '}
            <kbd className="rounded-sm border border-line px-1 font-mono">A</kbd> absent ·{' '}
            <kbd className="rounded-sm border border-line px-1 font-mono">L</kbd> late ·{' '}
            <kbd className="rounded-sm border border-line px-1 font-mono">?</kbd> help · Auto-save every 2s
          </>
        ) : (
          'Tap status per student. Auto-save every 2s.'
        )}
      </p>

      <RegisterSubmitDrawer
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        data={data}
        submitting={submit.isPending}
        onConfirm={handleSubmit}
      />
      <RegisterReopenDialog
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        onConfirm={handleReopen}
        submitting={reopen.isPending}
      />
      <RegisterKeyboardHelp open={showHelp} onClose={() => setShowHelp(false)} />
    </PageWrapper>
  );
}