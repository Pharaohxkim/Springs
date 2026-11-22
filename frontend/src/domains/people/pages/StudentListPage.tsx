import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus, UploadSimple, UsersThree, MagnifyingGlass, ArrowDown,
} from '@phosphor-icons/react';
import {
  PageHeader, Button, Select, EmptyState, useToast, Skeleton, IconButton, Tooltip,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import {
  PageWrapper, SearchInput, useMediaQuery, useKeyboardShortcuts, MobileFAB,
} from '@/domains/_shared/ui';
import { useGrades, useStreams, useYears, useCurrentAcademicContext } from '@/domains/academic';
import { useStudentsInfinite } from '../hooks';
import type { StudentFilters } from '../hooks/students';
import type { StudentListItem } from '../types';
import { StudentRow } from '../components/StudentRow';
import { StudentPreview } from '../components/StudentPreview';
import { BulkActionBar } from '../components/BulkActionBar';
import { TransferDrawer } from '../components/TransferDrawer';
import { ChangeStatusDrawer } from '../components/ChangeStatusDrawer';

export default function StudentListPage() {
  const nav = useNavigate();
  const toast = useToast();
  const splitView = useMediaQuery('(min-width: 1024px)');
  const [params] = useSearchParams();

  const current = useCurrentAcademicContext();
  const years = useYears();
  const grades = useGrades();
  const yearId = current.year?.id ?? years.data?.[0]?.id ?? '';
  const streams = useStreams({ year_id: yearId || null, active: true });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active_only');
  const [streamId, setStreamId] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [onlyAlerts, setOnlyAlerts] = useState(params.get('alert') === '1');

  const filters: StudentFilters = {
    search,
    stream_id: streamId || null,
    grade_id: gradeId || null,
    status:
      status === 'active_only' ? null : status === 'all' ? null : status,
    include_exited: status === 'all',
  };

  // 'active_only' is the default: shows active + suspended. If user picks a
  // specific exit status or 'all', we include exited.
  const query = useStudentsInfinite(filters);

  const students = useMemo(
    () => (query.data?.pages ?? []).flatMap((p) => p.items),
    [query.data],
  );
  const filtered = useMemo(
    () => (onlyAlerts ? students.filter((s) => s.medical_alert) : students),
    [students, onlyAlerts],
  );

  const total = query.data?.pages[0]?.total ?? 0;

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [transferOpen, setTransferOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({
    n: () => nav('/people/students/new'),
    '/': (e) => {
      e.preventDefault();
      searchRef.current?.focus();
    },
    Escape: () => {
      if (selectedIds.size > 0) setSelectedIds(new Set());
      else setPreviewId(null);
    },
  });

  // Auto-select first student when list loads on desktop
  useEffect(() => {
    if (splitView && filtered.length > 0 && !previewId) {
      setPreviewId(filtered[0].id);
    }
  }, [splitView, filtered, previewId]);

  const previewStudent = filtered.find((s) => s.id === previewId) ?? null;
  const selectedStudents = filtered.filter((s) => selectedIds.has(s.id));

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activateStudent = (s: StudentListItem) => {
    if (splitView) setPreviewId(s.id);
    else nav(`/people/students/${s.id}`);
  };

  const clearSelection = () => setSelectedIds(new Set());

  const onRowSuccess = () => {
    setTransferOpen(false);
    setStatusOpen(false);
    clearSelection();
    void query.refetch();
  };

  const statusOptions = [
    { value: 'active_only', label: 'Active & suspended' },
    { value: 'all', label: 'All (incl. exited)' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'graduated', label: 'Graduated' },
    { value: 'transferred', label: 'Transferred' },
    { value: 'withdrawn', label: 'Withdrawn' },
    { value: 'expelled', label: 'Expelled' },
  ];

  const streamOptions = [
    { value: '', label: 'All streams' },
    ...(streams.data ?? []).map((s) => ({
      value: s.id,
      label: `${s.grade_name} · ${s.name}`,
    })),
  ];

  const gradeOptions = [
    { value: '', label: 'All grades' },
    ...(grades.data ?? []).map((g) => ({ value: g.id, label: g.name })),
  ];

  // Header content, shared between mobile and desktop
  const headerBlock = (
    <>
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-h2 font-display text-ink flex-1 min-w-0">
          Students
          {total > 0 ? (
            <span className="ml-2 text-caption font-sans font-normal text-ink-muted tabular-nums">
              {total}
            </span>
          ) : null}
        </h1>
        <Can permission="people.student.import">
          <Tooltip content="Import CSV">
            <IconButton
              aria-label="Import CSV"
              size="sm"
              onClick={() => toast.info('Import wizard', 'Ships in Part 2.4.')}
              className="hidden lg:inline-flex"
            >
              <UploadSimple size={16} weight="bold" />
            </IconButton>
          </Tooltip>
        </Can>
        <Can permission="people.student.create">
          <Button
            variant="primary"
            size="sm"
            onClick={() => nav('/people/students/new')}
            className="hidden lg:inline-flex"
          >
            <Plus size={16} weight="bold" />
            New student
          </Button>
        </Can>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <MagnifyingGlass
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
            aria-hidden
          />
          <input
            ref={searchRef}
            placeholder="Search name or admission…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border border-line-input bg-paper-raised pl-9 pr-3 text-small text-ink"
          />
        </div>
        <div className="w-36">
          <Select value={status} onValueChange={setStatus} options={statusOptions} />
        </div>
        <div className="w-40 hidden sm:block">
          <Select value={streamId} onValueChange={setStreamId} options={streamOptions} />
        </div>
        <div className="w-32 hidden xl:block">
          <Select value={gradeId} onValueChange={setGradeId} options={gradeOptions} />
        </div>
        <button
          type="button"
          onClick={() => setOnlyAlerts((v) => !v)}
          className={`rounded-md border px-2 py-1.5 text-caption transition-colors duration-fast press whitespace-nowrap ${
            onlyAlerts
              ? 'border-state-danger bg-state-danger/10 text-state-danger'
              : 'border-line text-ink-muted hover:text-ink'
          }`}
        >
          ⚠ Alerts
        </button>
      </div>
    </>
  );

  // List content
  const listContent = (
    <>
      {query.isLoading ? (
        <div className="flex flex-col gap-1 p-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="h-4 w-4 rounded-sm shrink-0" />
              <Skeleton className="h-9 w-9 rounded-full shrink-0" />
              <div className="flex-1 flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8">
          <EmptyState
            title={
              search || streamId || gradeId || onlyAlerts
                ? 'No students match your filters'
                : 'No students yet'
            }
            description={
              search || streamId || gradeId || onlyAlerts
                ? 'Try clearing the filters or searching by a different name.'
                : 'Add the first student or import a CSV to get started.'
            }
            action={
              !search && !streamId && !gradeId && !onlyAlerts ? (
                <Can permission="people.student.create">
                  <Button variant="primary" size="md" onClick={() => nav('/people/students/new')}>
                    <Plus size={16} weight="bold" />
                    New student
                  </Button>
                </Can>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 p-2">
          {filtered.map((s) => (
            <StudentRow
              key={s.id}
              student={s}
              selected={selectedIds.has(s.id)}
              active={previewId === s.id}
              onToggleSelected={() => toggleSelected(s.id)}
              onActivate={() => activateStudent(s)}
            />
          ))}
          {query.hasNextPage ? (
            <div className="flex justify-center py-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                <ArrowDown size={14} weight="bold" />
                Load more
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </>
  );

  // Split view (desktop)
  if (splitView) {
    return (
      <div className="grid grid-cols-[420px_1fr] h-[calc(100vh-56px)]">
        <aside className="flex flex-col min-h-0 border-r border-line bg-paper">
          <div className="shrink-0 border-b border-line px-4 py-3">
            {headerBlock}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {listContent}
          </div>
          <BulkActionBar
            selectedCount={selectedIds.size}
            selected={selectedStudents}
            onTransfer={() => setTransferOpen(true)}
            onChangeStatus={() => setStatusOpen(true)}
            onClear={clearSelection}
          />
        </aside>
        <section className="overflow-y-auto bg-paper">
          {previewStudent ? (
            <div className="px-8 py-8 max-w-2xl">
              <StudentPreview student={previewStudent} />
            </div>
          ) : filtered.length === 0 && !query.isLoading ? (
            <div className="h-full flex items-center justify-center p-12">
              <div className="max-w-sm text-center">
                <UsersThree size={48} className="text-ink-faint mx-auto mb-3" />
                <h2 className="text-h3 font-display text-ink mb-1">
                  No student selected
                </h2>
                <p className="text-small text-ink-muted">
                  Select a row on the left to preview the student, or use the filters to narrow the list.
                </p>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12">
              <UsersThree size={48} className="text-ink-faint mb-3" />
              <h2 className="text-h3 font-display text-ink mb-1">
                {total} student{total === 1 ? '' : 's'}
              </h2>
              <p className="text-small text-ink-muted text-center max-w-sm">
                Pick a row to preview, or use the checkboxes to run bulk actions across several students.
              </p>
            </div>
          )}
        </section>

        <TransferDrawer
          open={transferOpen}
          onClose={() => setTransferOpen(false)}
          students={selectedStudents.map((s) => ({
            id: s.id,
            name: s.full_name,
            current_stream_id: s.current_stream_id,
          }))}
          onDone={onRowSuccess}
        />
        <ChangeStatusDrawer
          open={statusOpen}
          onClose={() => setStatusOpen(false)}
          students={selectedStudents.map((s) => ({
            id: s.id,
            name: s.full_name,
            status: s.status,
          }))}
          onDone={onRowSuccess}
        />
      </div>
    );
  }

  // Mobile / tablet: standard page flow, card list
  return (
    <PageWrapper>
      <PageHeader
        title="Students"
        subtitle="Every student in the school."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Students' },
        ]}
      />

      <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 bg-paper border-b border-line mb-4">
        {headerBlock}
      </div>

      {query.isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            search || streamId || gradeId || onlyAlerts
              ? 'No students match your filters'
              : 'No students yet'
          }
          description="Add the first student to get started."
          action={
            <Can permission="people.student.create">
              <Button variant="primary" size="md" onClick={() => nav('/people/students/new')}>
                <Plus size={16} weight="bold" />
                New student
              </Button>
            </Can>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => nav(`/people/students/${s.id}`)}
                className="w-full bg-paper-raised border border-line rounded-md p-4 text-left press"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-small font-medium text-ink truncate">
                      {s.full_name}
                    </div>
                    <div className="text-caption text-ink-muted mt-0.5 tabular-nums">
                      {s.admission_number}
                    </div>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-caption">
                      {s.stream_name ? (
                        <span className="text-ink-muted">{s.grade_name} · {s.stream_name}</span>
                      ) : (
                        <span className="text-state-warn">No stream</span>
                      )}
                      {s.medical_alert ? (
                        <span className="text-state-danger">⚠ Medical alert</span>
                      ) : null}
                    </div>
                  </div>
                  <span className="text-caption text-ink-muted tabular-nums shrink-0">
                    {s.age}y
                  </span>
                </div>
              </button>
            </li>
          ))}
          {query.hasNextPage ? (
            <li className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                Load more
              </Button>
            </li>
          ) : null}
        </ul>
      )}

      <Can permission="people.student.create">
        <MobileFAB
          onClick={() => nav('/people/students/new')}
          icon={<Plus size={22} weight="bold" />}
          label="New student"
        />
      </Can>
    </PageWrapper>
  );
}