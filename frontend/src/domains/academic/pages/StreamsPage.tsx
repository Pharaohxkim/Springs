import { useMemo, useState } from 'react';
import { PlusIcon, CopyIcon } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, Select, StampBadge, RuledRule, useToast } from '@/foundation/design';
import { ActionButton, Can, useCan } from '@/foundation/permissions';
import { PageWrapper, DataTable, FormDrawer, MobileFAB, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useStreams, useGrades, useYears, useCreateStream, useCloneStreams, useSuggestStreamName } from '../hooks';

export default function StreamsPage() {
  const toast = useToast();
  const { allowed: canReadYears } = useCan('academic.year.read');
  const { allowed: canManageStreams } = useCan('academic.stream.manage');
  const years = useYears(canReadYears);
  const grades = useGrades();
  const create = useCreateStream();
  const clone = useCloneStreams();
  const suggest = useSuggestStreamName();

  const currentYear = useMemo(() => {
    const list = years.data ?? [];
    return list.find((y) => y.is_current) ?? list[0] ?? null;
  }, [years.data]);

  const [yearId, setYearId] = useState('');
  const [gradeId, setGradeId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const effectiveYearId = yearId !== '' ? yearId : currentYear?.id ?? '';
  const effectiveYear = (years.data ?? []).find((y) => y.id === effectiveYearId);
  const yearLocked = !!effectiveYear?.locked_at;

  const streams = useStreams({
    year_id: effectiveYearId === '' ? null : effectiveYearId,
    grade_id: gradeId === '' ? null : gradeId,
    active: statusFilter === 'all' ? null : statusFilter === 'active',
  });

  const [showNew, setShowNew] = useState(false);
  const [showClone, setShowClone] = useState(false);

  // New stream form state
  const [pickedGradeId, setPickedGradeId] = useState('');
  const [pickedName, setPickedName] = useState('');
  const [pickedCapacity, setPickedCapacity] = useState('');

  // Clone form state
  const [fromYear, setFromYear] = useState('');
  const [toYear, setToYear] = useState('');
  const [cloneError, setCloneError] = useState('');

  useKeyboardShortcuts({
    n: () => { if (canManageStreams) setShowNew(true); },
    c: () => { if (canManageStreams) setShowClone(true); },
  });

  const openNew = () => {
    setPickedGradeId('');
    setPickedName('');
    setPickedCapacity('');
    setShowNew(true);
  };

  const onPickGrade = (gid: string) => {
    setPickedGradeId(gid);
    if (!gid) return;
    suggest.mutate({ yearId: effectiveYearId, gradeId: gid }, {
      onSuccess: (name) => {
        setPickedName(name);
      },
    });
  };

  const rows = streams.data ?? [];

  return (
    <PageWrapper>
      <PageHeader
        title="Streams"
        subtitle={
          canReadYears
            ? `Class streams for ${effectiveYear?.name ?? 'the current year'}.`
            : 'Streams available to your role scope.'
        }
        breadcrumb={[
          { label: 'Home', to: '/' },
          ...(canReadYears ? [{ label: 'Academic', to: '/academic' }] : [{ label: 'Academic' }]),
          { label: 'Streams' },
        ]}
        actions={
          <>
            <ActionButton
              permission="academic.stream.manage"
              deniedFallback={null}
              loadingFallback={null}
              variant="secondary"
              size="md"
              onClick={() => {
                setShowClone(true);
              }}
            >
              <CopyIcon size={16} weight="bold" />
              Clone to year
            </ActionButton>
            <ActionButton
              permission="academic.stream.manage"
              deniedFallback={null}
              loadingFallback={null}
              variant="primary"
              size="md"
              onClick={openNew}
              disabled={!effectiveYearId || yearLocked}
            >
              <PlusIcon size={16} weight="bold" />
              New stream
            </ActionButton>
          </>
        }
      />

      <div className="flex flex-wrap gap-3 mb-6">
        {canReadYears ? (
          <Field label="Year" className="w-56">
            <Select
              value={effectiveYearId}
              onValueChange={setYearId}
              placeholder="Choose a year"
              options={(years.data ?? []).map((y) => ({
                value: y.id,
                label: `${y.name}${y.is_current ? ' · current' : ''}`,
              }))}
            />
          </Field>
        ) : null}
        <Field label="Grade" className="w-48">
          <Select
            value={gradeId}
            onValueChange={setGradeId}
            options={[
              { value: '', label: 'All grades' },
              ...(grades.data ?? []).map((g) => ({ value: g.id, label: g.name })),
            ]}
          />
        </Field>
        <Field label="Status" className="w-44">
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              if (value === 'all' || value === 'active' || value === 'inactive') {
                setStatusFilter(value);
              }
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </Field>
      </div>

      <DataTable
        loading={streams.isLoading}
        error={streams.error ?? (canReadYears ? years.error : null) ?? grades.error}
        onRetry={() => {
          void Promise.all([
            streams.refetch(),
            ...(canReadYears ? [years.refetch()] : []),
            grades.refetch(),
          ]);
        }}
        rows={rows}
        rowKey={(s) => s.id}
        rowLink={(s) => `/academic/streams/${s.id}`}
        empty={{
          title: statusFilter === 'inactive'
            ? 'No inactive streams'
            : canManageStreams
              ? 'No streams yet'
              : 'No streams available',
          description:
            statusFilter === 'inactive'
              ? `There are no inactive streams for ${effectiveYear?.name ?? 'this year'}.`
              : canManageStreams
                ? 'Create the first stream for this year.'
                : 'No streams currently appear in your role scope.',
          action:
            statusFilter === 'inactive' || !canManageStreams ? null : (
              <ActionButton
                permission="academic.stream.manage"
                deniedFallback={null}
                loadingFallback={null}
                variant="primary"
                size="md"
                onClick={openNew}
                disabled={yearLocked}
              >
                Create stream
              </ActionButton>
            ),
        }}
        columns={[
          {
            key: 'name',
            header: 'Name',
            cell: (s) => <span className="text-small font-medium text-ink">{s.name}</span>,
          },
          {
            key: 'grade',
            header: 'Grade',
            cell: (s) => <span className="text-small text-ink-muted">{s.grade_name}</span>,
          },
          {
            key: 'teacher',
            header: 'Class teacher',
            cell: (s) => (
              <span className="text-small text-ink-muted">{s.class_teacher_name ?? '—'}</span>
            ),
          },
          {
            key: 'capacity',
            header: 'Capacity',
            align: 'right',
            cell: (s) => <span className="text-small tabular-nums text-ink-muted">{s.capacity ?? '—'}</span>,
            hideOnMobile: true,
          },
          {
            key: 'status',
            header: 'Status',
            cell: (s) => <StampBadge tone={s.is_active ? 'success' : 'draft'}>{s.is_active ? 'active' : 'inactive'}</StampBadge>,
          },
        ]}
        footer={
          <>
            <RuledRule className="mb-3" />
            <span>
              {rows.length} stream{rows.length === 1 ? '' : 's'}
              {gradeId ? ' · filtered by grade' : ''}
              {statusFilter !== 'all' ? ` · ${statusFilter}` : ''}
            </span>
          </>
        }
      />

      <Can permission="academic.stream.manage">
        <MobileFAB onClick={openNew} icon={<PlusIcon size={22} weight="bold" />} label="New stream" />
      </Can>

      <FormDrawer
        open={showNew}
        onClose={() => {
          setShowNew(false);
        }}
        title="New stream"
        {...(yearLocked ? { description: 'Year is locked; new streams cannot be created.' } : {})}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setShowNew(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="new-stream-form"
              variant="primary"
              size="md"
              loading={create.isPending}
              disabled={yearLocked}
            >
              Create
            </Button>
          </>
        }
      >
        <form
          id="new-stream-form"
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate(
              {
                year_id: effectiveYearId,
                grade_id: pickedGradeId,
                name: pickedName,
                capacity: pickedCapacity ? Number(pickedCapacity) : null,
                class_teacher_id: null,
              },
              {
                onSuccess: () => {
                  toast.success('Stream created', pickedName);
                  setShowNew(false);
                },
                onError: (err) => {
                  toast.error('Could not create', err.message);
                },
              },
            );
          }}
        >
          <Field label="Grade" required>
            <Select
              value={pickedGradeId}
              onValueChange={onPickGrade}
              options={[
                { value: '', label: 'Choose…' },
                ...(grades.data ?? []).filter((g) => g.is_active).map((g) => ({ value: g.id, label: g.name })),
              ]}
            />
          </Field>
          <Field label="Name" required>
            <Input
              value={pickedName}
              onChange={(e) => {
                setPickedName(e.target.value);
              }}
            />
          </Field>
          <Field label="Capacity" hint="Optional; enter a whole number.">
            <Input
              type="number"
              min={1}
              step={1}
              value={pickedCapacity}
              onChange={(e) => {
                setPickedCapacity(e.target.value);
              }}
              placeholder="30"
            />
          </Field>
        </form>
      </FormDrawer>

      <FormDrawer
        open={showClone}
        onClose={() => {
          setShowClone(false);
        }}
        title="Clone streams"
        description="Copies stream names and capacities from one year to another, skipping duplicates."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                setShowClone(false);
              }}
            >
              Close
            </Button>
            <Button
              type="submit"
              form="clone-streams-form"
              variant="primary"
              size="md"
              loading={clone.isPending}
            >
              Clone
            </Button>
          </>
        }
      >
        <form
          id="clone-streams-form"
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (fromYear === toYear) {
              setCloneError('Choose two different academic years.');
              return;
            }
            clone.mutate(
              { fromYearId: fromYear, toYearId: toYear },
              {
                onSuccess: (n) => {
                  toast.success('Streams cloned', `${String(n)} new stream${n === 1 ? '' : 's'} created.`);
                  setShowClone(false);
                },
                onError: (err) => {
                  toast.error('Could not clone', err.message);
                },
              },
            );
          }}
        >
          <Field label="From year" required>
            <Select
              value={fromYear}
              onValueChange={(value) => {
                setFromYear(value);
                setCloneError('');
              }}
              options={[{ value: '', label: 'Choose…' }, ...(years.data ?? []).map((y) => ({ value: y.id, label: y.name }))]}
            />
          </Field>
          <Field
            label="To year"
            required
            {...(cloneError ? { error: cloneError } : {})}
          >
            <Select
              value={toYear}
              onValueChange={(value) => {
                setToYear(value);
                setCloneError('');
              }}
              options={[{ value: '', label: 'Choose…' }, ...(years.data ?? []).map((y) => ({ value: y.id, label: y.name }))]}
            />
          </Field>
        </form>
      </FormDrawer>
    </PageWrapper>
  );
}