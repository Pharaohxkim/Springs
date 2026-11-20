import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Lock, LockOpen, Pencil } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, StampBadge, Separator, RuledRule, Skeleton, EmptyState, ErrorState, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useYear, useUpdateYear, useSetCurrentYear, useLockYear, useUnlockYear } from '../hooks';
import { TermBadge } from '../components/Badges';

export default function YearDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data, isLoading, error, refetch } = useYear(id);
  const update = useUpdateYear();
  const setCurrent = useSetCurrentYear();
  const lock = useLockYear();
  const unlock = useUnlockYear();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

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

  const beginEdit = () => {
    setName(data.name);
    setStartDate(data.start_date);
    setEndDate(data.end_date);
    setEditing(true);
  };

  const save = () => {
    update.mutate(
      { yearId: data.id, patch: { name, start_date: startDate, end_date: endDate } },
      {
        onSuccess: () => { toast.success('Year updated', name); setEditing(false); refetch(); },
        onError: (err) => toast.error('Could not update', (err as Error).message),
      },
    );
  };

  return (
    <PageWrapper>
      <PageHeader
        title={data.name}
        subtitle={`${data.start_date} → ${data.end_date}`}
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
                  onClick={() => setCurrent.mutate(data.id, {
                    onSuccess: () => toast.success('Set as current year', data.name),
                  })}
                >
                  Set current
                </Button>
              ) : null}
            </Can>
            <Can permission="academic.year.manage">
              <Button
                variant="secondary"
                size="md"
                onClick={() =>
                  (isLocked ? unlock : lock).mutate(data.id, {
                    onSuccess: () => {
                      toast.success(isLocked ? 'Year unlocked' : 'Year locked', data.name);
                      refetch();
                    },
                  })
                }
              >
                {isLocked ? <LockOpen size={16} weight="bold" /> : <Lock size={16} weight="bold" />}
                {isLocked ? 'Unlock' : 'Lock'}
              </Button>
            </Can>
            <Can permission="academic.year.manage">
              {!editing && !isLocked ? (
                <Button variant="primary" size="md" onClick={beginEdit}>
                  <Pencil size={16} weight="bold" />
                  Edit
                </Button>
              ) : null}
            </Can>
          </>
        }
      />

      <DetailLayout
        main={
          <>
            {editing ? (
              <form
                className="bg-paper-raised border border-line rounded-md p-5 flex flex-col gap-4"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  save();
                }}
              >
                <Field label="Name" required>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Start date" required>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      max={endDate || undefined}
                    />
                  </Field>
                  <Field label="End date" required>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      min={startDate || undefined}
                    />
                  </Field>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="md" onClick={() => setEditing(false)}>Cancel</Button>
                  <Button type="submit" variant="primary" size="md" loading={update.isPending}>Save</Button>
                </div>
              </form>
            ) : null}

            <section className="bg-paper-raised border border-line rounded-md p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-h4 font-display text-ink">Terms</h2>
                <Link to={`/academic/years/${data.id}/terms`} className="text-caption text-petrol hover:underline">
                  manage terms
                </Link>
              </div>
              {data.terms.length === 0 ? (
                <p className="text-small text-ink-muted">No terms in this year.</p>
              ) : (
                <ul className="flex flex-col">
                  {data.terms.map((t) => (
                    <li key={t.id} className="border-t border-line first:border-t-0">
                      <Link
                        to={`/academic/terms/${t.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-paper-sunk/40 transition-colors duration-fast rounded-sm px-2 -mx-2"
                      >
                        <div>
                          <div className="text-small font-medium text-ink">{t.name}</div>
                          <div className="text-caption tabular-nums text-ink-muted">
                            {t.start_date} → {t.end_date}
                          </div>
                        </div>
                        <TermBadge term={t} />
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
                  <dd className="tabular-nums text-ink">{data.terms.length}</dd>
                </div>
              </dl>
              <RuledRule className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Created</div>
                <div className="text-ink">{new Date(data.created_at).toLocaleDateString()}</div>
              </div>
            </section>
          </>
        }
      />
    </PageWrapper>
  );
}