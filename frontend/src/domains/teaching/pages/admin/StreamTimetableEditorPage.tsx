import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CaretDown, Lightning, Trash, ArrowClockwise, CheckCircle,
} from '@phosphor-icons/react';
import {
  Button, PageHeader, StampBadge, Skeleton, EmptyState, Select, useToast, cn,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, FormDrawer } from '@/domains/_shared/ui';
import {
  useStreamTimetableDraft,
  useTimetableConflicts,
  useClearDraft,
  useAmendFromPublished,
  usePublishTimetable,
} from '../../hooks';
import { TimetableGrid } from '../../components/timetable/TimetableGrid';
import { ConflictsPanel } from '../../components/timetable/ConflictsPanel';
import { StreamTeacherWorkloadSummary } from '../../components/timetable/StreamTeacherWorkloadSummary';
import { CellEditorDrawer } from '../../components/timetable/CellEditorDrawer';
import { GenerateDrawer } from '../../components/timetable/GenerateDrawer';
import { PublishDrawer } from '../../components/timetable/PublishDrawer';
import { StreamSettingsDrawer } from '../../components/timetable/StreamSettingsDrawer';
import type { TimetableSlotItem } from '../../types';

const EMPTY_TIMETABLE_SLOTS: TimetableSlotItem[] = [];

export default function StreamTimetableEditorPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const draft = useStreamTimetableDraft(id);
  const conflicts = useTimetableConflicts(id);
  const clearDraft = useClearDraft();
  const amend = useAmendFromPublished();
  const publish = usePublishTimetable();

  const [cellEditor, setCellEditor] = useState<{ day: number; period: number; slot: TimetableSlotItem | null } | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [focusTeacherId, setFocusTeacherId] = useState('');
  const [focusSubjectId, setFocusSubjectId] = useState('');

  const slotCount = draft.data?.slots.length ?? 0;
  const slots = draft.data?.slots ?? EMPTY_TIMETABLE_SLOTS;
  const subjectOptions = useMemo(() => {
    const subjects = new Map<string, string>();
    for (const slot of slots) subjects.set(slot.subject_id, `${slot.subject_code} · ${slot.subject_name}`);
    return [
      { value: '', label: 'All subjects' },
      ...Array.from(subjects, ([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [slots]);
  const teacherOptions = useMemo(() => {
    const teachers = new Map<string, string>();
    for (const slot of slots) teachers.set(slot.teacher_profile_id, slot.teacher_name);
    return [
      { value: '', label: 'All teachers' },
      ...Array.from(teachers, ([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [slots]);
  const activeSubjectFilter = subjectOptions.some((option) => option.value === focusSubjectId)
    ? focusSubjectId
    : '';
  const activeTeacherFilter = teacherOptions.some((option) => option.value === focusTeacherId)
    ? focusTeacherId
    : '';
  const blockingCount = conflicts.data?.blocking_count ?? 0;
  const warningCount = conflicts.data?.warning_count ?? 0;
  const hasDraft = slotCount > 0;
  const publishedVersion = draft.data?.published_version;
  const nextVersionNumber = (publishedVersion?.version_number ?? 0) + 1;

  const staleIds = useMemo(() => {
    const set = new Set<string>();
    if (!conflicts.data) return set;
    for (const c of conflicts.data.warnings) {
      if (c.kind === 'stale_published_slot' && c.slot_id) set.add(c.slot_id);
    }
    return set;
  }, [conflicts.data]);

  if (draft.isLoading) {
    return (
      <PageWrapper size="full">
        <Skeleton className="h-10 w-64 mb-6" />
        <Skeleton className="h-96 w-full" />
      </PageWrapper>
    );
  }
  if (!draft.data) {
    return (
      <PageWrapper size="full">
        <EmptyState
          title="Stream not found"
          action={<Button variant="secondary" onClick={() => nav('/teaching/timetable')}>Back</Button>}
        />
      </PageWrapper>
    );
  }

  const { stream, template } = draft.data;
  const yearLocked = !!stream.year_locked_at;

  if (!template) {
    return (
      <PageWrapper size="full">
        <PageHeader
          title={stream.name}
          subtitle={`${stream.grade_name} · ${stream.year_name}`}
          breadcrumb={[
            { label: 'Home', to: '/' },
            { label: 'Teaching' },
            { label: 'Timetable', to: '/teaching/timetable' },
            { label: stream.name },
          ]}
        />
        <EmptyState
          title="No template assigned"
          description="Assign a template to this stream, or create one."
          action={
            <Button
              variant="primary"
              size="md"
              onClick={() => setSettingsOpen(true)}
            >
              Assign template
            </Button>
          }
        />
        <StreamSettingsDrawer
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          streamId={stream.id}
          currentTemplateId={null}
          onSaved={() => void draft.refetch()}
        />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper size="full">
      <PageHeader
        title={stream.name}
        subtitle={`${stream.grade_name} · ${stream.year_name} · Template: ${template.name}`}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Teaching' },
          { label: 'Timetable', to: '/teaching/timetable' },
          { label: stream.name },
        ]}
        actions={
          <>
            <Link to="/teaching/timetable">
              <Button variant="ghost" size="md">
                <ArrowLeft size={14} weight="bold" />
                Back
              </Button>
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-2">
          {publishedVersion ? (
            <StampBadge tone="success">
              Published v{publishedVersion.version_number}
            </StampBadge>
          ) : null}
          {hasDraft ? (
            <StampBadge tone="warning">
              {publishedVersion ? 'Draft in progress' : 'Draft only'}
            </StampBadge>
          ) : null}
          {yearLocked ? <StampBadge tone="danger">Year locked</StampBadge> : null}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Can permission="teaching.timetable.amend">
            <Button
              variant="ghost"
              size="md"
              onClick={() => setSettingsOpen(true)}
              disabled={yearLocked}
            >
              Template settings
            </Button>
          </Can>
          <Can permission="teaching.timetable.amend">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setClearConfirmOpen(true)}
              disabled={!hasDraft || yearLocked}
            >
              <Trash size={14} weight="bold" />
              Clear draft
            </Button>
          </Can>
          <Can permission="teaching.timetable.generate">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setGenerateOpen(true)}
              disabled={yearLocked}
            >
              <Lightning size={14} weight="bold" />
              Generate
            </Button>
          </Can>
          <Can permission="teaching.timetable.amend">
            <Button
              variant="secondary"
              size="md"
              disabled={!publishedVersion || yearLocked}
              onClick={() => {
                if (!confirm('Replace current draft with a copy of the published version?')) return;
                amend.mutate(stream.id, {
                  onSuccess: (count) => {
                    toast.success('Draft amended', `${count} slots copied from published version`);
                    void draft.refetch();
                  },
                  onError: (err) => toast.error('Amend failed', err.message),
                });
              }}
            >
              <ArrowClockwise size={14} weight="bold" />
              Amend from published
            </Button>
          </Can>
          <Can permission="teaching.timetable.publish">
            <Button
              variant="primary"
              size="md"
              disabled={!hasDraft || blockingCount > 0 || yearLocked}
              onClick={() => setPublishOpen(true)}
            >
              <CheckCircle size={14} weight="bold" />
              Publish v{nextVersionNumber}
            </Button>
          </Can>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <label
            htmlFor="timetable-focus-subject"
            className="mb-1.5 block text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
          >
            Focus subject
          </label>
          <Select
            id="timetable-focus-subject"
            value={activeSubjectFilter}
            onValueChange={setFocusSubjectId}
            options={subjectOptions}
          />
        </div>
        <div className="w-full max-w-xs">
          <label
            htmlFor="timetable-focus-teacher"
            className="mb-1.5 block text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
          >
            Focus teacher
          </label>
          <Select
            id="timetable-focus-teacher"
            value={activeTeacherFilter}
            onValueChange={setFocusTeacherId}
            options={teacherOptions}
          />
        </div>
        {activeSubjectFilter || activeTeacherFilter ? (
          <>
            <p className="pb-2 text-caption text-ink-muted">
              Matching slots are highlighted; other scheduled slots remain visible.
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFocusSubjectId('');
                setFocusTeacherId('');
              }}
            >
              Clear focus
            </Button>
          </>
        ) : null}
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_18rem]">
        <TimetableGrid
          periods={template.periods}
          slots={slots}
          editable={!yearLocked}
          onCellClick={(day, period, slot) => setCellEditor({ day, period, slot })}
          conflicts={[...(conflicts.data?.blocking ?? []), ...(conflicts.data?.warnings ?? [])]}
          staleIds={staleIds}
          focusTeacherId={activeTeacherFilter}
          focusSubjectId={activeSubjectFilter}
        />
        <StreamTeacherWorkloadSummary slots={slots} />
      </div>

      {conflicts.data ? (
        <ConflictsPanel
          blocking={conflicts.data.blocking}
          warnings={conflicts.data.warnings}
          onJumpToSlot={(day, period) => {
            const slot = slots.find(
              (candidate) => candidate.day_of_week === day && candidate.period_index === period,
            ) ?? null;
            setCellEditor({ day, period, slot });
          }}
        />
      ) : null}

      <CellEditorDrawer
        open={!!cellEditor}
        onClose={() => setCellEditor(null)}
        streamId={stream.id}
        day={cellEditor?.day ?? 1}
        period={cellEditor?.period ?? 1}
        existingSlot={cellEditor?.slot ?? null}
        onSaved={() => {
          void draft.refetch();
          void conflicts.refetch();
        }}
      />

      <GenerateDrawer
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        streamId={stream.id}
        gradeSequence={stream.grade_sequence}
        hasDraft={hasDraft}
        onGenerated={() => {
          void draft.refetch();
          void conflicts.refetch();
        }}
      />

      <PublishDrawer
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        streamId={stream.id}
        streamName={stream.name}
        nextVersionNumber={nextVersionNumber}
        blockingCount={blockingCount}
        warningCount={warningCount}
        slotCount={slotCount}
        onPublished={() => {
          void draft.refetch();
          void conflicts.refetch();
        }}
      />

      <StreamSettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        streamId={stream.id}
        currentTemplateId={template.id}
        onSaved={() => void draft.refetch()}
      />

      <FormDrawer
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="Clear draft"
        description="This removes all draft slots for this stream. The published version is unaffected."
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="md" onClick={() => setClearConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="md"
              loading={clearDraft.isPending}
              onClick={() =>
                clearDraft.mutate(stream.id, {
                  onSuccess: (count) => {
                    toast.success('Draft cleared', `${count} slots removed`);
                    setClearConfirmOpen(false);
                    void draft.refetch();
                    void conflicts.refetch();
                  },
                  onError: (err) => toast.error('Clear failed', err.message),
                })
              }
            >
              Clear {slotCount} slot{slotCount === 1 ? '' : 's'}
            </Button>
          </>
        }
      >
        <p className="text-small text-ink-muted">
          You are about to remove {slotCount} draft slot{slotCount === 1 ? '' : 's'} from{' '}
          <strong className="text-ink">{stream.name}</strong>. This cannot be undone.
        </p>
      </FormDrawer>
    </PageWrapper>
  );
}