import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  PlusIcon,
  UploadSimpleIcon,
  UsersThreeIcon,
  MagnifyingGlassIcon,
  ArrowDownIcon,
  FunnelSimpleIcon,
  XIcon,
  PauseCircleIcon,
  WarningIcon,
} from '@phosphor-icons/react';
import {
  PageHeader,
  Button,
  Select,
  EmptyState,
  ErrorState,
  Skeleton,
  IconButton,
  Tooltip,
  Sheet,
  Avatar,
  listRowFeedback,
  RoleNote,
} from '@/foundation/design';
import { Can, useCan } from '@/foundation/permissions';
import { PageWrapper, useMediaQuery, useKeyboardShortcuts, MobileFAB } from '@/domains/_shared/ui';
import { useGrades, useStreams, useYears, useCurrentAcademicContext } from '@/domains/academic';
import { useStudentOverviewCounts, useStudentsInfinite } from '../hooks';
import type { StudentFilters } from '../hooks/students';
import type { StudentListItem } from '../types';
import { StudentRow } from '../components/StudentRow';
import { StudentPreview } from '../components/StudentPreview';
import { StudentStatusBadge } from '../components/StudentStatusBadge';
import { MedicalAlertBadge } from '../components/MedicalAlertBadge';
import { formatStreamLabel } from '../constants';
import { BulkActionBar } from '../components/BulkActionBar';
import { TransferDrawer } from '../components/TransferDrawer';
import { ChangeStatusDrawer } from '../components/ChangeStatusDrawer';

export default function StudentListPage() {
  const nav = useNavigate();
  const { allowed: canReadProfile } = useCan('people.student.profile.read');
  const { allowed: canReadMedical } = useCan('people.student.medical.read');
  const { allowed: canCreateStudent } = useCan('people.student.create');
  const splitView = useMediaQuery('(min-width: 1024px)');
  const [params, setParams] = useSearchParams();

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
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filters: StudentFilters = {
    search,
    stream_id: streamId || null,
    grade_id: gradeId || null,
    status: status === 'active_only' ? null : status === 'all' ? null : status,
    include_exited: status === 'all',
  };

  // 'active_only' is the default: shows active + suspended. If user picks a
  // specific exit status or 'all', we include exited.
  const query = useStudentsInfinite(filters);
  const overview = useStudentOverviewCounts();

  const students = useMemo(() => (query.data?.pages ?? []).flatMap((p) => p.items), [query.data]);
  const alertFilterActive = canReadMedical && onlyAlerts;
  const loadedAlertCount = canReadMedical
    ? students.filter((student) => student.medical_alert).length
    : 0;
  const filtered = useMemo(
    () => (alertFilterActive ? students.filter((s) => s.medical_alert) : students),
    [students, alertFilterActive],
  );

  const total = query.data?.pages[0]?.total ?? 0;
  let countLabel: string;
  if (query.isLoading) countLabel = 'Loading students...';
  else if (alertFilterActive) {
    countLabel = `${String(filtered.length)} matches in ${String(students.length)} loaded`;
  } else countLabel = `${String(total)} students`;
  const activeFilterCount =
    Number(search.trim() !== '') +
    Number(status !== 'active_only') +
    Number(streamId !== '') +
    Number(gradeId !== '') +
    Number(alertFilterActive);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [transferOpen, setTransferOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const selectVisibleRef = useRef<HTMLInputElement>(null);
  const previewButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const visibleSelectedCount = filtered.filter((student) => selectedIds.has(student.id)).length;
  const allVisibleSelected = filtered.length > 0 && visibleSelectedCount === filtered.length;
  const hasActiveFilters = activeFilterCount > 0;

  useEffect(() => {
    if (selectVisibleRef.current) {
      selectVisibleRef.current.indeterminate =
        visibleSelectedCount > 0 && visibleSelectedCount < filtered.length;
    }
  }, [filtered.length, visibleSelectedCount]);

  useEffect(() => {
    setSelectedIds(new Set());
    setPreviewId(null);
  }, [search, status, streamId, gradeId, alertFilterActive]);

  const closePreview = () => {
    const closedStudentId = previewId;
    setPreviewId(null);
    if (closedStudentId) {
      requestAnimationFrame(() => {
        previewButtonRefs.current.get(closedStudentId)?.focus();
      });
    }
  };

  useKeyboardShortcuts({
    n: () => {
      nav('/people/students/new');
    },
    '/': (e) => {
      e.preventDefault();
      searchRef.current?.focus();
    },
    Escape: () => {
      if (previewId) closePreview();
      else if (selectedIds.size > 0) setSelectedIds(new Set());
    },
  });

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
    if (splitView || !canReadProfile) setPreviewId(s.id);
    else nav(`/people/students/${s.id}`);
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const setAlertFilter = (enabled: boolean) => {
    setOnlyAlerts(enabled);
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (enabled) next.set('alert', '1');
        else next.delete('alert');
        return next;
      },
      { replace: true },
    );
  };

  const clearFilters = () => {
    setSearch('');
    setStatus('active_only');
    setStreamId('');
    setGradeId('');
    setAlertFilter(false);
    setFiltersOpen(false);
  };

  const toggleSelectVisible = () => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      for (const student of filtered) {
        if (allVisibleSelected) next.delete(student.id);
        else next.add(student.id);
      }
      return next;
    });
  };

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
      label: formatStreamLabel(s.grade_name, s.name) ?? s.name,
    })),
  ];

  const gradeOptions = [
    { value: '', label: 'All grades' },
    ...(grades.data ?? []).map((g) => ({ value: g.id, label: g.name })),
  ];

  const activeFilters: { key: string; label: string; remove: () => void }[] = [];
  if (search.trim()) {
    activeFilters.push({
      key: 'search',
      label: `Search: ${search.trim()}`,
      remove: () => {
        setSearch('');
      },
    });
  }
  if (status !== 'active_only') {
    activeFilters.push({
      key: 'status',
      label: `Status: ${statusOptions.find((option) => option.value === status)?.label ?? status}`,
      remove: () => {
        setStatus('active_only');
      },
    });
  }
  if (streamId) {
    activeFilters.push({
      key: 'stream',
      label: `Stream: ${streamOptions.find((option) => option.value === streamId)?.label ?? 'Selected stream'}`,
      remove: () => {
        setStreamId('');
      },
    });
  }
  if (gradeId) {
    activeFilters.push({
      key: 'grade',
      label: `Grade: ${gradeOptions.find((option) => option.value === gradeId)?.label ?? 'Selected grade'}`,
      remove: () => {
        setGradeId('');
      },
    });
  }
  if (alertFilterActive) {
    activeFilters.push({
      key: 'alerts',
      label: 'Medical alerts',
      remove: () => {
        setAlertFilter(false);
      },
    });
  }

  const overviewMetrics = [
    {
      label: 'Active',
      description: 'Active students',
      value: overview.data?.active,
      loading: overview.isLoading,
      unavailable: overview.isError,
      icon: UsersThreeIcon,
      tone: 'border-l-petrol',
    },
    {
      label: 'Suspended',
      description: 'Suspended students',
      value: overview.data?.suspended,
      loading: overview.isLoading,
      unavailable: overview.isError,
      icon: PauseCircleIcon,
      tone: 'border-l-state-warn',
    },
    ...(canReadMedical ? [{
      label: 'Alerts',
      description: 'Medical alerts among currently loaded students',
      value: loadedAlertCount,
      loading: query.isLoading,
      unavailable: query.isError && !query.data,
      icon: WarningIcon,
      tone: 'border-l-state-danger',
    }] : []),
  ];

  const overviewCards = (
    <div className={`grid grid-cols-2 gap-2 sm:gap-3 ${canReadMedical ? 'sm:grid-cols-3' : ''}`}>
      {overviewMetrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <div
            key={metric.label}
            role="group"
            aria-label={metric.description}
            title={metric.description}
            className={`flex min-w-0 items-center justify-between gap-2 rounded-md border border-line border-l-[3px] ${metric.tone} bg-paper-raised px-3 py-2.5 sm:px-4`}
          >
            <div className="min-w-0">
              <p className="text-micro font-medium uppercase tracking-wide text-ink-muted">
                {metric.label}
              </p>
              {metric.loading ? (
                <Skeleton className="mt-1 h-6 w-10" />
              ) : (
                <p className="mt-0.5 text-h3 font-display tabular-nums text-ink">
                  {metric.unavailable ? '—' : new Intl.NumberFormat().format(metric.value ?? 0)}
                </p>
              )}
            </div>
            <Icon size={18} className="hidden shrink-0 text-ink-muted sm:block" aria-hidden />
          </div>
        );
      })}
    </div>
  );

  const overviewError = overview.isError ? (
    <div
      className="flex items-center justify-between gap-3 rounded-md border border-state-warn/30 bg-state-warn/5 px-3 py-2 text-caption text-ink-muted"
      role="alert"
    >
      <span>Student overview counts are unavailable.</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          void overview.refetch();
        }}
      >
        Retry
      </Button>
    </div>
  ) : null;

  // Header content, shared between mobile and desktop
  const headerBlock = (
    <>
      <RoleNote entity="students" />
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlassIcon
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
              aria-hidden
            />
            <input
              ref={searchRef}
              aria-label="Search students by name or admission number"
              placeholder="Search name or admission…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              className="touch-target h-11 w-full rounded-md border border-line-input bg-paper-raised pl-9 pr-10 text-small text-ink transition-colors duration-fast hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                }}
                aria-label="Clear student search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-ink-muted hover:bg-paper-sunk hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
              >
                <XIcon size={14} weight="bold" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-sm border border-line bg-paper-sunk px-1.5 py-0.5 font-mono text-micro text-ink-muted">
                /
              </kbd>
            )}
          </div>
          {canReadMedical ? <button
            type="button"
            aria-pressed={alertFilterActive}
            aria-label={`Filter students with medical alerts, ${String(loadedAlertCount)} among loaded results${alertFilterActive ? ', active' : ''}`}
            title="Medical alert count among currently loaded students"
            onClick={() => {
              setAlertFilter(!alertFilterActive);
            }}
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-caption font-medium transition-colors duration-fast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] press sm:px-3 ${
              alertFilterActive
                ? 'border-state-danger bg-state-danger/10 text-state-danger'
                : 'border-line bg-paper-raised text-ink-muted hover:border-state-danger/40 hover:text-state-danger'
            }`}
          >
            <WarningIcon size={14} weight={alertFilterActive ? 'fill' : 'regular'} aria-hidden />
            <span>Alerts</span>
            <span
              className={`min-w-5 rounded-pill px-1 text-center tabular-nums ${
                alertFilterActive ? 'bg-state-danger/10' : 'bg-paper-sunk'
              }`}
            >
              {loadedAlertCount}
            </span>
          </button> : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden w-36 xl:block">
            <Select
              value={status}
              onValueChange={setStatus}
              options={statusOptions}
              aria-label="Filter students by status"
            />
          </div>
          <div className="hidden w-40 xl:block">
            <Select
              value={streamId}
              onValueChange={setStreamId}
              options={streamOptions}
              aria-label="Filter students by stream"
            />
          </div>
          <div className="hidden w-32 xl:block">
            <Select
              value={gradeId}
              onValueChange={setGradeId}
              options={gradeOptions}
              aria-label="Filter students by grade"
            />
          </div>
          <Button
            type="button"
            variant={activeFilterCount > 0 ? 'secondary' : 'ghost'}
            size="sm"
            className="xl:hidden"
            onClick={() => {
              setFiltersOpen(true);
            }}
            aria-label={`Open student filters${activeFilterCount ? `, ${String(activeFilterCount)} active` : ''}`}
          >
            <FunnelSimpleIcon size={16} weight="bold" />
            Filters{activeFilterCount > 0 ? ` · ${String(activeFilterCount)}` : ''}
          </Button>
        </div>
      </div>
      {activeFilters.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Active student filters">
          <span className="text-micro font-medium uppercase tracking-wide text-ink-muted">
            Active filters
          </span>
          {activeFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={filter.remove}
              aria-label={`Remove ${filter.label} filter`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-pill border border-line bg-paper-raised px-2.5 py-1 text-caption text-ink hover:border-line-strong hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
            >
              <span className="truncate">{filter.label}</span>
              <XIcon size={12} weight="bold" className="shrink-0 text-ink-muted" aria-hidden />
            </button>
          ))}
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-sm px-1.5 py-1 text-caption font-medium text-petrol hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
          >
            Clear all
          </button>
        </div>
      ) : null}
      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen} title="Filter students">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-caption font-medium text-ink">Status</span>
            <Select
              value={status}
              onValueChange={setStatus}
              options={statusOptions}
              aria-label="Filter students by status"
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-caption font-medium text-ink">Stream</span>
            <Select
              value={streamId}
              onValueChange={setStreamId}
              options={streamOptions}
              aria-label="Filter students by stream"
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-caption font-medium text-ink">Grade</span>
            <Select
              value={gradeId}
              onValueChange={setGradeId}
              options={gradeOptions}
              aria-label="Filter students by grade"
            />
          </div>
          {canReadMedical ? (
            <Button
              type="button"
              variant={alertFilterActive ? 'secondary' : 'ghost'}
              size="md"
              className={alertFilterActive ? 'text-state-danger' : ''}
              aria-pressed={alertFilterActive}
              onClick={() => {
                setAlertFilter(!alertFilterActive);
              }}
            >
              <WarningIcon size={16} weight={alertFilterActive ? 'fill' : 'regular'} />
              Medical alerts only
              <span className="ml-auto rounded-pill bg-paper-sunk px-2 py-0.5 text-caption tabular-nums">
                {loadedAlertCount}
              </span>
            </Button>
          ) : null}
          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <Button type="button" variant="ghost" size="md" onClick={clearFilters}>
              Clear filters
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setFiltersOpen(false);
              }}
            >
              Show results
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );

  // List content
  const listContent = (
    <>
      {query.isError && !query.data ? (
        <div className="p-4">
          <ErrorState
            title="Couldn't load students"
            message={
              query.error instanceof Error
                ? query.error.message
                : 'Check your connection and try again.'
            }
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <>
          {query.isError ? (
            <div
              role="status"
              className="mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-state-warn/30 bg-paper-raised px-3 py-2.5"
            >
              <p className="text-caption text-ink-muted">
                Showing saved results; the latest refresh failed.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void query.refetch();
                }}
              >
                Try again
              </Button>
            </div>
          ) : null}
          {query.isLoading ? (
            <div
              role="status"
              aria-label="Loading students"
              aria-busy="true"
              className="flex flex-col gap-1 p-2"
            >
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
            <div className="p-3 sm:p-5">
              <EmptyState
                icon={
                  hasActiveFilters ? (
                    <MagnifyingGlassIcon size={40} className="text-ink-faint" aria-hidden />
                  ) : (
                    <UsersThreeIcon size={40} className="text-ink-faint" aria-hidden />
                  )
                }
                title={
                  hasActiveFilters
                    ? 'No students match your filters'
                    : canCreateStudent
                      ? 'No students yet'
                      : 'No students in your scope'
                }
                description={
                  query.isFetchNextPageError
                    ? 'Could not load the next group of students. Retry to check for more matches.'
                    : alertFilterActive && query.hasNextPage
                      ? 'No matches in the loaded results yet. Load more students to check the remaining records.'
                      : hasActiveFilters
                        ? 'Try clearing the filters or searching by a different name.'
                        : canCreateStudent
                          ? 'Add the first student to get started.'
                          : canReadProfile
                            ? 'No student records are currently available to your account.'
                            : 'No students currently appear in your assigned stream scope.'
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {hasActiveFilters ? (
                      <Button variant="secondary" size="md" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    ) : (
                      <Can permission="people.student.create">
                        <Button
                          variant="primary"
                          size="md"
                          onClick={() => {
                            nav('/people/students/new');
                          }}
                        >
                          <PlusIcon size={16} weight="bold" />
                          New student
                        </Button>
                      </Can>
                    )}
                    {alertFilterActive && query.hasNextPage ? (
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => {
                          void query.fetchNextPage();
                        }}
                        loading={query.isFetchingNextPage}
                      >
                        {query.isFetchNextPageError ? 'Retry loading students' : 'Load more'}
                      </Button>
                    ) : null}
                  </div>
                }
              />
            </div>
          ) : (
            <>
              {splitView && !previewStudent ? (
                <div className="overflow-x-auto">
                  <table aria-label="Students" className="w-full min-w-[760px]">
                    <thead>
                      <tr className="bg-paper-sunk text-left">
                        <th scope="col" className="w-12 px-3 py-3">
                          <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                            <input
                              ref={selectVisibleRef}
                              type="checkbox"
                              checked={allVisibleSelected}
                              onChange={toggleSelectVisible}
                              className="h-4 w-4"
                              aria-label={`Select all ${String(filtered.length)} loaded students`}
                            />
                          </label>
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                        >
                          Student
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                        >
                          Admission number
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                        >
                          Grade &amp; stream
                        </th>
                        {canReadProfile ? (
                          <th
                            scope="col"
                            className="px-4 py-3 text-right text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                          >
                            Age
                          </th>
                        ) : null}
                        <th
                          scope="col"
                          className="px-4 py-3 text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                        >
                          Status
                        </th>
                        {canReadMedical ? <th
                          scope="col"
                          className="px-4 py-3 text-center text-micro font-medium uppercase tracking-[0.08em] text-ink-muted"
                        >
                          Alert
                        </th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((student) => {
                        const selected = selectedIds.has(student.id);
                        return (
                          <tr
                            key={student.id}
                            aria-selected={selected}
                            className={`list-row border-t border-line ${listRowFeedback({ selected, active: false })} ${
                              selected ? 'bg-paper-sunk/70' : ''
                            }`}
                          >
                            <td className="px-3 py-2">
                              <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => {
                                    toggleSelected(student.id);
                                  }}
                                  className="h-4 w-4"
                                  aria-label={`Select ${student.full_name}`}
                                />
                              </label>
                            </td>
                            <td className="px-4 py-2">
                              <button
                                ref={(node) => {
                                  if (node) previewButtonRefs.current.set(student.id, node);
                                  else previewButtonRefs.current.delete(student.id);
                                }}
                                type="button"
                                onClick={() => {
                                  setPreviewId(student.id);
                                }}
                                aria-label={`Preview ${student.full_name}`}
                                className="press flex min-h-11 min-w-0 items-center gap-3 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                              >
                                <Avatar
                                  name={student.full_name}
                                  seed={student.id}
                                  src={canReadProfile ? student.photo_url : null}
                                  size={40}
                                />
                                <span className="min-w-0 truncate text-small font-medium text-ink">
                                  {student.full_name}
                                </span>
                              </button>
                            </td>
                            <td className="px-4 py-2 font-mono text-small tabular-nums text-ink-muted">
                              {student.admission_number}
                            </td>
                            <td className="px-4 py-2 text-small text-ink">
                              {formatStreamLabel(student.grade_name, student.stream_name) ??
                                'Not assigned'}
                            </td>
                            {canReadProfile ? (
                              <td className="px-4 py-2 text-right text-small tabular-nums text-ink">
                                {student.age ?? '—'}
                              </td>
                            ) : null}
                            <td className="px-4 py-2">
                              <StudentStatusBadge status={student.status} />
                            </td>
                            {canReadMedical ? (
                              <td className="px-4 py-2 text-center">
                                {student.medical_alert ? (
                                  <MedicalAlertBadge compact />
                                ) : (
                                  <span
                                    className="text-caption text-ink-faint"
                                    aria-label="No medical alert"
                                  >
                                    —
                                  </span>
                                )}
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <>
                  <label className="mx-3 mt-2 flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-caption text-ink-muted hover:bg-paper-sunk/60">
                    <input
                      ref={selectVisibleRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectVisible}
                      className="h-4 w-4"
                      aria-label={`Select all ${String(filtered.length)} loaded students`}
                    />
                    Select all {filtered.length} loaded students
                  </label>
                  <div
                    role="list"
                    aria-label="Students"
                    className={`flex flex-col p-2 ${splitView ? 'gap-0.5' : 'gap-2'}`}
                  >
                    {filtered.map((student) => (
                      <StudentRow
                        key={student.id}
                        student={student}
                        canReadProfile={canReadProfile}
                        canReadMedical={canReadMedical}
                        selected={selectedIds.has(student.id)}
                        active={previewId === student.id}
                        buttonRef={(node) => {
                          if (node) previewButtonRefs.current.set(student.id, node);
                          else previewButtonRefs.current.delete(student.id);
                        }}
                        layout={splitView ? 'list' : 'card'}
                        onToggleSelected={() => {
                          toggleSelected(student.id);
                        }}
                        onActivate={() => {
                          activateStudent(student);
                        }}
                      />
                    ))}
                  </div>
                </>
              )}
              {query.hasNextPage ? (
                <div className="flex justify-center py-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      void query.fetchNextPage();
                    }}
                    loading={query.isFetchingNextPage}
                  >
                    <ArrowDownIcon size={14} weight="bold" />
                    Load more
                  </Button>
                </div>
              ) : null}
              {query.isFetchNextPageError && filtered.length > 0 ? (
                <div
                  className="flex items-center justify-center gap-3 px-3 pb-3 text-caption text-state-danger"
                  role="alert"
                >
                  Couldn’t load more students.
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void query.fetchNextPage();
                    }}
                    loading={query.isFetchingNextPage}
                  >
                    Retry
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </>
  );

  const bulkDrawers = (
    <>
      <TransferDrawer
        open={transferOpen}
        onClose={() => {
          setTransferOpen(false);
        }}
        students={selectedStudents.map((student) => ({
          id: student.id,
          name: student.full_name,
          current_stream_id: student.current_stream_id,
        }))}
        onDone={onRowSuccess}
      />
      <ChangeStatusDrawer
        open={statusOpen}
        onClose={() => {
          setStatusOpen(false);
        }}
        students={selectedStudents.map((student) => ({
          id: student.id,
          name: student.full_name,
          status: student.status,
        }))}
        onDone={onRowSuccess}
      />
    </>
  );

  // Split view (desktop)
  if (splitView) {
    return (
      <div className="flex h-[calc(100vh-56px)] min-h-0 flex-col bg-paper">
        <header className="shrink-0 border-b border-line px-5 py-3 2xl:px-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h1 className="text-h2 font-display text-ink">Students</h1>
              <p className="mt-1 text-caption text-ink-muted">
                Manage enrolment, class placement, and student support.{' '}
                <span className="ml-2 tabular-nums">{countLabel}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Can permission="people.student.import">
                <Tooltip content="Import CSV">
                  <IconButton
                    aria-label="Import CSV"
                    size="sm"
                    onClick={() => {
                      nav('/people/students/import');
                    }}
                    className="hidden lg:inline-flex"
                  >
                    <UploadSimpleIcon size={16} weight="bold" />
                  </IconButton>
                </Tooltip>
              </Can>
              <Can permission="people.student.create">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    nav('/people/students/new');
                  }}
                >
                  <PlusIcon size={16} weight="bold" />
                  New student
                </Button>
              </Can>
            </div>
          </div>
          <div className="mt-4 grid gap-2 sm:gap-3">
            {overviewCards}
            {overviewError}
          </div>
        </header>
        <div
          className={`grid min-h-0 flex-1 ${
            previewStudent
              ? 'grid-cols-[minmax(320px,40%)_minmax(0,1fr)] 2xl:grid-cols-[minmax(380px,40%)_minmax(0,1fr)]'
              : 'grid-cols-1'
          }`}
        >
          <aside
            className={`flex min-h-0 flex-col bg-paper ${previewStudent ? 'border-r border-line' : ''}`}
          >
            <div className="shrink-0 border-b border-line px-4 py-3">{headerBlock}</div>
            <div className="min-h-0 flex-1 overflow-y-auto" aria-busy={query.isFetching}>
              {listContent}
            </div>
            <BulkActionBar
              selectedCount={selectedIds.size}
              selected={selectedStudents}
              onTransfer={() => {
                setTransferOpen(true);
              }}
              onChangeStatus={() => {
                setStatusOpen(true);
              }}
              onClear={clearSelection}
            />
          </aside>
          {previewStudent ? (
            <section className="overflow-y-auto bg-paper-sunk/30">
              <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-8 2xl:px-12">
                <StudentPreview
                  student={previewStudent}
                  onClose={closePreview}
                  canReadProfile={canReadProfile}
                  canReadMedical={canReadMedical}
                />
              </div>
            </section>
          ) : null}
        </div>

        {bulkDrawers}
      </div>
    );
  }

  // Mobile / tablet: standard page flow, card list
  return (
    <PageWrapper>
      <PageHeader
        title="Students"
        subtitle={
          query.data
            ? `${countLabel} · Every student in the school.`
            : 'Every student in the school.'
        }
        compactOnMobile
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'People', to: '/people' },
          { label: 'Students' },
        ]}
      />

      <div className="mb-5 space-y-2 lg:hidden">
        {overviewCards}
        {overviewError}
      </div>

      <div className="sticky top-0 z-10 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 bg-paper border-b border-line mb-4">
        {headerBlock}
      </div>

      <div aria-busy={query.isFetching}>{listContent}</div>

      <BulkActionBar
        selectedCount={selectedIds.size}
        selected={selectedStudents}
        onTransfer={() => {
          setTransferOpen(true);
        }}
        onChangeStatus={() => {
          setStatusOpen(true);
        }}
        onClear={clearSelection}
      />
      {bulkDrawers}

      {selectedIds.size === 0 ? (
        <Can permission="people.student.create">
          <MobileFAB
            onClick={() => {
              nav('/people/students/new');
            }}
            icon={<PlusIcon size={22} weight="bold" />}
            label="New student"
          />
        </Can>
      ) : null}
    </PageWrapper>
  );
}
