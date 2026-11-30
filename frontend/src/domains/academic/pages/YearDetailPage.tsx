import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRightIcon, LockIcon, LockOpenIcon, PencilIcon, PlusIcon } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, StampBadge, Separator, RuledRule, Skeleton, EmptyState, ErrorState, useToast } from '@/foundation/design';
import { ActionButton, Can } from '@/foundation/permissions';
import { PageWrapper, DetailLayout, FormDrawer } from '@/domains/_shared/ui';
import {
  useYear,
  useUpdateYear,
  useSetCurrentYear,
  useLockYear,
  useUnlockYear,
  useCreateTerm,
} from '../hooks';
import {
  formatAcademicDate,
  formatAcademicDateRange,
  formatAcademicTimestamp,
} from '../formatters';

export default function YearDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useYear(id);
  const update = useUpdateYear();
  const setCurrent = useSetCurrentYear();
  const lock = useLockYear();
  const unlock = useUnlockYear();
  const createTerm = useCreateTerm();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [addingTerm, setAddingTerm] = useState(false);
  const [termName, setTermName] = useState('');
  const [termSequence, setTermSequence] = useState(1);
  const [termStartDate, setTermStartDate] = useState('');
  const [termEndDate, setTermEndDate] = useState('');

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (error) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load this academic year"
          message={error.message}
          onRetry={() => { void refetch(); }}
        />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper>
        <EmptyState title="Year not found" />
      </PageWrapper>
    );
  }

  const isLocked = !!data.locked_at;
  const orderedTerms = [...data.terms].sort((a, b) => a.sequence - b.sequence);
  const termsOutsideYear = orderedTerms.filter(
    (term) => term.start_date < data.start_date || term.end_date > data.end_date,
  );

  const beginEdit = () => {
    setName(data.name);
    setStartDate(data.start_date);
    setEndDate(data.end_date);
    setEditing(true);
  };

  const beginAddTerm = () => {
    const nextSequence = Math.max(0, ...orderedTerms.map((term) => term.sequence)) + 1;
    setTermSequence(nextSequence);
    setTermName(`Term ${String(nextSequence)}`);
    setTermStartDate('');
    setTermEndDate('');
    setAddingTerm(true);
  };

  const save = () => {
    update.mutate(
      { yearId: data.id, patch: { name, start_date: startDate, end_date: endDate } },
      {
        onSuccess: () => {
          toast.success('Year updated', name);
          setEditing(false);
          void refetch();
        },
        onError: (err) => {
          toast.error('Could not update', err.message);
        },
      },
    );
  };

  return (
    <PageWrapper>
      <PageHeader
        title={data.name}
        subtitle={formatAcademicDateRange(data.start_date, data.end_date)}
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Years', to: '/academic/years' },
          { label: data.name },
        ]}
        actions={
          <>
            <Can permission="academic.year.manage">
              {!data.is_current ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setCurrent.mutate(data.id, {
                      onSuccess: () => {
                        toast.success('Set as current year', data.name);
                      },
                    });
                  }}
                >
                  Set current
                </Button>
              ) : null}
            </Can>
            <Can permission="academic.year.manage">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  (isLocked ? unlock : lock).mutate(data.id, {
                    onSuccess: () => {
                      toast.success(isLocked ? 'Year unlocked' : 'Year locked', data.name);
                      void refetch();
                    },
                  });
                }}
              >
                {isLocked ? (
                  <LockOpenIcon size={16} weight="bold" />
                ) : (
                  <LockIcon size={16} weight="bold" />
                )}
                {isLocked ? 'Unlock' : 'Lock'}
              </Button>
            </Can>
            {!editing && !isLocked ? (
              <ActionButton
                permission="academic.year.manage"
                variant="primary"
                size="md"
                onClick={beginEdit}
              >
                <PencilIcon size={16} weight="bold" />
                Edit
              </ActionButton>
            ) : null}
          </>
        }
      />

      <DetailLayout
        main={
          <>
            {editing ? (
              <form
                className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  save();
                }}
              >
                <Field label="Name" required>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                    }}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Start date" required>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                      }}
                      max={endDate || undefined}
                    />
                  </Field>
                  <Field label="End date" required>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => {
                        setEndDate(e.target.value);
                      }}
                      min={startDate || undefined}
                    />
                  </Field>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="md" loading={update.isPending}>Save</Button>
                </div>
              </form>
            ) : null}

            <section className="bg-paper-raised border border-line rounded-md p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-h4 font-display text-ink">Terms</h2>
                  <p className="mt-1 text-caption text-ink-muted">
                    {orderedTerms.length} term{orderedTerms.length === 1 ? '' : 's'} in this academic year
                  </p>
                </div>
                <Can permission="academic.term.manage">
                  {!isLocked ? (
                    <Button variant="secondary" size="sm" onClick={beginAddTerm}>
                      <PlusIcon size={16} weight="bold" />
                      Add term
                    </Button>
                  ) : null}
                </Can>
              </div>
              {termsOutsideYear.length > 0 ? (
                <div
                  role="status"
                  aria-label="Term date warning"
                  className="mb-4 rounded-md border border-state-warn/30 bg-state-warn/5 px-4 py-3"
                >
                  <p className="text-small font-medium text-ink">
                    Some term dates fall outside this academic year
                  </p>
                  <ul className="mt-2 flex flex-col gap-2 text-caption text-ink-muted">
                    {termsOutsideYear.map((term) => (
                      <li key={term.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <span className="font-medium text-ink">{term.name}</span>
                          {term.start_date < data.start_date
                            ? ` starts ${formatAcademicDate(term.start_date)}, before the year begins`
                            : ''}
                          {term.end_date > data.end_date
                            ? ` ends ${formatAcademicDate(term.end_date)}, after the year ends`
                            : ''}
                          .
                        </span>
                        <Link
                          to={`/academic/terms/${term.id}`}
                          className="shrink-0 font-medium text-petrol hover:underline"
                        >
                          Review term
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {orderedTerms.length === 0 ? (
                <p className="rounded-sm border border-dashed border-line-strong px-4 py-6 text-center text-small text-ink-muted">
                  {isLocked
                    ? 'This year has no terms. Unlock it before adding a term.'
                    : 'No terms yet. Add the first term to define this year’s schedule.'}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {orderedTerms.map((t) => (
                    <li key={t.id}>
                      <Link
                        to={`/academic/terms/${t.id}`}
                        className="group -mx-2 flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-sm px-2 py-3 transition-colors duration-fast hover:bg-paper-sunk/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-paper-sunk text-small font-semibold tabular-nums text-ink-muted">
                            {t.sequence}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-small font-medium text-ink">
                              {t.name}
                            </span>
                            <span className="mt-0.5 block text-caption tabular-nums text-ink-muted">
                              {formatAcademicDateRange(t.start_date, t.end_date)}
                            </span>
                          </span>
                        </div>
                        <span className="flex shrink-0 items-center gap-2">
                          {t.is_current ? <StampBadge tone="success">current</StampBadge> : null}
                          {t.closed_at ? <StampBadge tone="warning">closed</StampBadge> : null}
                          <ArrowRightIcon
                            size={16}
                            weight="bold"
                            className="text-ink-muted transition-transform duration-fast group-hover:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <dl className="flex flex-col gap-3 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Status</dt>
                  <dd className="flex gap-1">
                    {data.is_current ? <StampBadge tone="success">current</StampBadge> : null}
                    {isLocked ? <StampBadge tone="warning">locked</StampBadge> : null}
                    {!data.is_current && !isLocked ? <span className="text-caption text-ink-muted">—</span> : null}
                  </dd>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Terms</dt>
                  <dd className="tabular-nums text-ink">{orderedTerms.length}</dd>
                </div>
              </dl>
              <RuledRule className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Created</div>
                <div className="text-ink">{formatAcademicTimestamp(data.created_at)}</div>
              </div>
            </section>
          </>
        }
      />

      <Can permission="academic.term.manage">
        <FormDrawer
          open={addingTerm}
          onClose={() => {
            setAddingTerm(false);
          }}
          title="Add academic term"
          description={`Add a non-overlapping term within ${data.name}.`}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => {
                  setAddingTerm(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="new-term-form"
                variant="primary"
                size="md"
                loading={createTerm.isPending}
              >
                Add term
              </Button>
            </>
          }
        >
          <form
            id="new-term-form"
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              createTerm.mutate(
                {
                  year_id: data.id,
                  name: termName.trim(),
                  sequence: termSequence,
                  start_date: termStartDate,
                  end_date: termEndDate,
                },
                {
                  onSuccess: () => {
                    toast.success('Term created', termName.trim());
                    setAddingTerm(false);
                    void refetch();
                  },
                  onError: (err) => {
                    toast.error('Could not create term', err.message);
                  },
                },
              );
            }}
          >
            <Field label="Term name" required>
              <Input
                required
                pattern=".*\S.*"
                title="Enter a term name."
                value={termName}
                onChange={(event) => {
                  setTermName(event.target.value);
                }}
              />
            </Field>
            <p className="text-caption text-ink-muted">
              Sequence {termSequence} · added after the existing terms
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Start date" required>
                <Input
                  type="date"
                  value={termStartDate}
                  min={data.start_date}
                  max={termEndDate || data.end_date}
                  required
                  onChange={(event) => {
                    setTermStartDate(event.target.value);
                  }}
                />
              </Field>
              <Field label="End date" required>
                <Input
                  type="date"
                  value={termEndDate}
                  min={termStartDate || data.start_date}
                  max={data.end_date}
                  required
                  onChange={(event) => {
                    setTermEndDate(event.target.value);
                  }}
                />
              </Field>
            </div>
          </form>
        </FormDrawer>
      </Can>
    </PageWrapper>
  );
}