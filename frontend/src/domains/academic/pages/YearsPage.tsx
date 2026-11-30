import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon } from '@phosphor-icons/react';
import { PageHeader, Button, Field, Input, StampBadge, RuledRule, useToast } from '@/foundation/design';
import { ActionButton, Can } from '@/foundation/permissions';
import { PageWrapper, DataTable, FormDrawer, MobileFAB, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useYears, useCreateYear, useSetCurrentYear } from '../hooks';
import { suggestYearName } from '../constants';
import { formatAcademicDateRange } from '../formatters';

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

  useKeyboardShortcuts({
    n: () => {
      setShowNew(true);
    },
  });

  const years = data ?? [];
  const currentYear = years.find((year) => year.is_current);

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
          <ActionButton
            permission="academic.year.manage"
            variant="primary"
            size="md"
            onClick={() => {
              setShowNew(true);
            }}
          >
            <PlusIcon size={16} weight="bold" />
            New year
          </ActionButton>
        }
      />

      {currentYear ? (
        <section
          aria-label="Current academic year"
          className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-md border border-line bg-paper-raised p-4 shadow-elev1 sm:p-5"
        >
          <div className="min-w-0">
            <p className="text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">
              Current academic year
            </p>
            <Link
              to={`/academic/years/${currentYear.id}`}
              className="mt-1 inline-block truncate text-body font-semibold text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              {currentYear.name}
            </Link>
            <p className="mt-1 text-caption tabular-nums text-ink-muted">
              {formatAcademicDateRange(currentYear.start_date, currentYear.end_date)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-caption text-ink-muted">
              {currentYear.term_count} terms · {currentYear.stream_count} streams
            </span>
            <StampBadge tone="success">current</StampBadge>
          </div>
        </section>
      ) : null}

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
            <ActionButton
              permission="academic.year.manage"
              variant="primary"
              size="md"
              onClick={() => {
                setShowNew(true);
              }}
            >
              Create year
            </ActionButton>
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
            cell: (y) => (
              <span className="text-caption tabular-nums text-ink-muted">
                {formatAcademicDateRange(y.start_date, y.end_date)}
              </span>
            ),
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
                    onSuccess: () => {
                      toast.success('Current year set', y.name);
                    },
                    onError: (err) => {
                      toast.error('Could not set current year', err.message);
                    },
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
          onClick={() => {
            setShowNew(true);
          }}
          icon={<PlusIcon size={22} weight="bold" />}
          label="New year"
        />
      </Can>

      <FormDrawer
        open={showNew}
        onClose={() => {
          setShowNew(false);
        }}
        title="New academic year"
        description="Terms 1, 2, and 3 will be created with placeholder dates. Edit them afterwards."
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
          onSubmit={(event) => {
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
                onError: (err) => {
                  toast.error('Could not create year', err.message);
                },
              },
            );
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
          <label className="flex items-center gap-2 text-small text-ink">
            <input
              type="checkbox"
              checked={autoTerms}
              onChange={(e) => {
                setAutoTerms(e.target.checked);
              }}
            />
            Auto-create First, Second, Third Term
          </label>
        </form>
      </FormDrawer>
    </PageWrapper>
  );
}