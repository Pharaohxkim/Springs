import { useMemo, useRef, useState } from 'react';
import { Copy, ListChecks, Users } from '@phosphor-icons/react';
import { PageHeader, Button, Select, EmptyState, Skeleton, cn } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, useKeyboardShortcuts, useDebounced } from '@/domains/_shared/ui';
import { useGrades, useYears, useCurrentAcademicContext } from '@/domains/academic';
import { useAllocations, useEligibleTeachers } from '../../hooks';
import { AllocationStreamGroup } from '../../components/allocation/AllocationStreamGroup';
import { AllocationByTeacherGroup } from '../../components/allocation/AllocationByTeacherGroup';
import { AllocationDetailDrawer } from '../../components/allocation/AllocationDetailDrawer';
import { CloneAllocationsDrawer } from '../../components/allocation/CloneAllocationsDrawer';
import type { AllocationRow } from '../../types';

type ViewMode = 'by_stream' | 'by_teacher';

export default function AllocationsListPage() {
  const current = useCurrentAcademicContext();
  const years = useYears();
  const grades = useGrades();

  const currentYearId = current.year?.id ?? years.data?.[0]?.id ?? '';
  const [yearId, setYearId] = useState(currentYearId);
  const [gradeId, setGradeId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [subjectSearch, setSubjectSearch] = useState('');
  const debouncedSubjectSearch = useDebounced(subjectSearch, 250);

  const [viewMode, setViewMode] = useState<ViewMode>('by_stream');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showClone, setShowClone] = useState(false);

  const effectiveYearId = yearId || currentYearId;

  const allocations = useAllocations({
    year_id: effectiveYearId || null,
    grade_id: gradeId || null,
    teacher_id: teacherId || null,
    active: true,
  });
  const teachers = useEligibleTeachers();
  const filteredAllocations = useMemo(() => {
    const items = allocations.data?.items ?? [];
    const query = debouncedSubjectSearch.trim().toLocaleLowerCase();
    return query
      ? items.filter((allocation) => allocation.subject_name.toLocaleLowerCase().includes(query))
      : items;
  }, [allocations.data?.items, debouncedSubjectSearch]);

  // Group by stream for by_stream mode
  const byStream = useMemo(() => {
    const items = filteredAllocations;
    const meta = allocations.data?.streams_meta ?? [];
    const map = new Map<string, AllocationRow[]>();
    for (const a of items) {
      const arr = map.get(a.stream_id) ?? [];
      arr.push(a);
      map.set(a.stream_id, arr);
    }
    return meta
      .map((m) => ({
        meta: m,
        allocations: (map.get(m.stream_id) ?? [])
          .slice()
          .sort((a, b) => a.subject_name.localeCompare(b.subject_name)),
      }))
      .filter((g) => g.allocations.length > 0 || gradeId === '' || g.meta.grade_id === gradeId);
  }, [filteredAllocations, allocations.data?.streams_meta, gradeId]);

  // Group by teacher for by_teacher mode
  const byTeacher = useMemo(() => {
    const map = new Map<
      string,
      { profileId: string; name: string; position: string; rows: AllocationRow[] }
    >();
    for (const a of filteredAllocations) {
      const existing = map.get(a.teacher_profile_id);
      if (existing) {
        existing.rows.push(a);
      } else {
        map.set(a.teacher_profile_id, {
          profileId: a.teacher_profile_id,
          name: a.teacher_name,
          position: a.teacher_position,
          rows: [a],
        });
      }
    }
    return Array.from(map.values())
      .map((g) => ({
        ...g,
        rows: g.rows
          .slice()
          .sort(
            (a, b) =>
              a.grade_sequence - b.grade_sequence ||
              a.stream_name.localeCompare(b.stream_name) ||
              a.subject_name.localeCompare(b.subject_name),
          ),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredAllocations]);

  const totalAllocations = filteredAllocations.length;
  const totalPeriodsAssigned = filteredAllocations.reduce((s, a) => s + a.periods_per_week, 0);

  const searchRef = useRef<HTMLInputElement>(null);
  useKeyboardShortcuts({
    '/': (e) => {
      e.preventDefault();
      searchRef.current?.focus();
    },
    v: () => setViewMode((m) => (m === 'by_stream' ? 'by_teacher' : 'by_stream')),
    r: () => allocations.refetch(),
  });

  return (
    <PageWrapper size="full">
      <PageHeader
        title="Allocations"
        subtitle="Which teacher teaches which subject to which stream."
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Teaching' }, { label: 'Allocations' }]}
        actions={
          <>
            <Can permission="teaching.allocation.manage">
              <Button variant="secondary" size="md" onClick={() => setShowClone(true)}>
                <Copy size={16} weight="bold" />
                Clone from year
              </Button>
            </Can>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3 mb-5">
        <div className="w-52">
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Year
          </label>
          <Select
            value={effectiveYearId}
            onValueChange={setYearId}
            options={(years.data ?? []).map((y) => ({
              value: y.id,
              label: `${y.name}${y.is_current ? ' · current' : ''}`,
            }))}
          />
        </div>
        <div className="w-40">
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Grade
          </label>
          <Select
            value={gradeId}
            onValueChange={setGradeId}
            options={[
              { value: '', label: 'All grades' },
              ...(grades.data ?? []).map((g) => ({ value: g.id, label: g.name })),
            ]}
          />
        </div>
        <div className="w-56">
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Teacher
          </label>
          <Select
            value={teacherId}
            onValueChange={setTeacherId}
            options={[
              { value: '', label: 'All teachers' },
              ...(teachers.data ?? []).map((t) => ({
                value: t.profile_id,
                label: t.full_name,
              })),
            ]}
          />
        </div>
        <div className="flex-1 min-w-[180px] max-w-xs">
          <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
            Subject
          </label>
          <input
            ref={searchRef}
            value={subjectSearch}
            onChange={(e) => setSubjectSearch(e.target.value)}
            placeholder="Filter subjects…"
            className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
        <div className="flex items-center rounded-md border border-line overflow-hidden">
          <button
            type="button"
            onClick={() => setViewMode('by_stream')}
            className={cn(
              'px-3 py-1.5 text-small transition-colors duration-fast press',
              viewMode === 'by_stream'
                ? 'bg-petrol/10 text-ink font-medium'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <ListChecks size={14} weight="bold" className="inline mr-1.5" />
            By stream
          </button>
          <button
            type="button"
            onClick={() => setViewMode('by_teacher')}
            className={cn(
              'px-3 py-1.5 text-small transition-colors duration-fast press border-l border-line',
              viewMode === 'by_teacher'
                ? 'bg-petrol/10 text-ink font-medium'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <Users size={14} weight="bold" className="inline mr-1.5" />
            By teacher
          </button>
        </div>

        <div className="text-caption text-ink-muted tabular-nums">
          {totalAllocations} allocation{totalAllocations === 1 ? '' : 's'} · {totalPeriodsAssigned}{' '}
          periods total
        </div>
      </div>

      {allocations.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-md" />
          ))}
        </div>
      ) : allocations.error ? (
        <EmptyState title="Could not load allocations" description={allocations.error.message} />
      ) : viewMode === 'by_stream' ? (
        <div className="flex flex-col gap-3">
          {byStream.length === 0 ? (
            <EmptyState
              title="No streams match your filters"
              description="Try clearing the grade filter."
            />
          ) : (
            byStream.map((g) => (
              <AllocationStreamGroup
                key={g.meta.stream_id}
                meta={g.meta}
                allocations={g.allocations}
                editable
                onOpenDetail={(a) => setDetailId(a.id)}
                onChanged={() => void allocations.refetch()}
                showStreamEditorLink
              />
            ))
          )}
        </div>
      ) : byTeacher.length === 0 ? (
        <EmptyState
          title="No allocations yet"
          description="Switch to By stream to open a stream editor and assign teachers."
          action={
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setViewMode('by_stream');
              }}
            >
              By stream
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {byTeacher.map((g) => (
            <AllocationByTeacherGroup
              key={g.profileId}
              teacherProfileId={g.profileId}
              teacherName={g.name}
              teacherPosition={g.position}
              allocations={g.rows}
              showTeacherLink
            />
          ))}
        </div>
      )}

      <div className="mt-8 text-caption text-ink-muted">
        Shortcuts: <kbd className="rounded-sm border border-line px-1 font-mono">/</kbd> filter ·{' '}
        <kbd className="rounded-sm border border-line px-1 font-mono">v</kbd> toggle view ·{' '}
        <kbd className="rounded-sm border border-line px-1 font-mono">r</kbd> refresh
      </div>

      <AllocationDetailDrawer
        open={!!detailId}
        onClose={() => setDetailId(null)}
        allocationId={detailId}
      />

      <CloneAllocationsDrawer
        open={showClone}
        onClose={() => setShowClone(false)}
        onDone={() => void allocations.refetch()}
      />
    </PageWrapper>
  );
}
