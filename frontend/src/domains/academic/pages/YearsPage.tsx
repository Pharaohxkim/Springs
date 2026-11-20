import { useState, type FormEvent } from 'react';
import { Plus } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, StampBadge, RuledRule, useToast } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { PageWrapper, DataTable, FormDrawer, MobileFAB, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useYears, useCreateYear, useSetCurrentYear } from '../hooks';
import { suggestYearName } from '../constants';

export default function YearsPage() {
  const toast = useToast();
  const { data, isLoading, error, refetch } = useYears();
  const create = useCreateYear();
  const setCurrent = useSetCurrentYear();

  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState(suggestYearName());
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [autoTerms, setAutoTerms] = useState(true);

  useKeyboardShortcuts({ n: () => setShowNew(true) });

  const years = data ?? [];

  return (
    <PageWrapper>
      <PageHeader
        title="Academic years"
        subtitle="Each year holds its own terms, streams, and calendar."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Years' },
        ]}
        actions={
          <Can permission="academic.year.manage">
            <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
              <Plus size={16} weight="bold" />
              New year
            </Button>
          </Can>
        }
      />

      <DataTable
        loading={isLoading}
        error={error}
        onRetry={() => { void refetch(); }}
        rows={years}
        rowKey={(y) => y.id}
        rowLink={(y) => `/academic/years/${y.id}`}
        empty={{
          title: 'No academic years yet',
          description: 'Create the first year to open the door.',
          action: (
            <Can permission="academic.year.manage">
              <Button variant="primary" size="md" onClick={() => setShowNew(true)}>
                Create year
              </Button>
            </Can>
          ),
        }}
        columns={[
          {
            key: 'name',
            header: 'Name',
            cell: (y) => (
              <div className="flex items-center gap-2">
                <span className="text-small text-ink">{y.name}</span>
                {y.is_current ? <StampBadge tone="success">current</StampBadge> : null}
                {y.locked_at ? <StampBadge tone="warning">locked</StampBadge> : null}
              </div>
            ),
          },
          {
            key: 'dates',
            header: 'Dates',
            cell: (y) => <span className="text-caption tabular-nums text-ink-muted">{y.start_date} → {y.end_date}</span>,
          },
          {
            key: 'terms',
            header: 'Terms',
            align: 'right',
            cell: (y) => <span className="text-small tabular-nums">{y.term_count}</span>,
            hideOnMobile: true,
          },
          {
            key: 'streams',
            header: 'Streams',
            align: 'right',
            cell: (y) => <span className="text-small tabular-nums">{y.stream_count}</span>,
            hideOnMobile: true,
          },
        ]}
        rowActions={(y) =>
          !y.is_current ? (
            <Can permission="academic.year.manage">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrent.mutate(y.id, {
                    onSuccess: () => toast.success('Current year set', y.name),
                    onError: (err) => toast.error('Could not set current year', err.message),
                  });
                }}
                disabled={setCurrent.isPending}
                className="text-caption text-petrol hover:underline"
              >
                Set current
              </button>
            </Can>
          ) : null
        }
        footer={
          <>
            <RuledRule className="mb-3" />
            <span>{years.length} year{years.length === 1 ? '' : 's'}</span>
          </>
        }
      />

      <Can permission="academic.year.manage">
        <MobileFAB
          onClick={() => setShowNew(true)}
          icon={<Plus size={22} weight="bold" />}
          label="New year"
        />
      </Can>

      <FormDrawer
        open={showNew}
        onClose={() => setShowNew(false)}
        title="New academic year"
        description="Terms 1, 2, and 3 will be created with placeholder dates. Edit them afterwards."
        footer={
          <>
            <Button type="button" variant="secondary" size="md" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button
              type="submit"
              form="new-year-form"
              variant="primary"
              size="md"
              loading={create.isPending}
            >
              Create
            </Button>
          </>
        }
      >
        <form
          id="new-year-form"
          className="flex flex-col gap-4"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            create.mutate(
              { name, start_date: startDate, end_date: endDate, auto_terms: autoTerms },
              {
                onSuccess: () => {
                  toast.success('Year created', name);
                  setShowNew(false);
                  setName(suggestYearName());
                  setStartDate('');
                  setEndDate('');
                },
                onError: (err) => toast.error('Could not create year', err.message),
              },
            );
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
          <label className="flex items-center gap-2 text-small text-ink">
            <input
              type="checkbox"
              checked={autoTerms}
              onChange={(e) => setAutoTerms(e.target.checked)}
            />
            Auto-create First, Second, Third Term
          </label>
        </form>
      </FormDrawer>
    </PageWrapper>
  );
}