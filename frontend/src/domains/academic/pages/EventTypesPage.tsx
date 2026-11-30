import { useState } from 'react';
import { PlusIcon } from '@phosphor-icons/react';
import { PageHeader, Button, EmptyState, ErrorState, Field, Input, StampBadge, Toggle, RuledRule, Skeleton, useToast } from '@/foundation/design';
import { ActionButton, Can } from '@/foundation/permissions';
import { PageWrapper, FormDrawer } from '@/domains/_shared/ui';
import { useEventTypes, useCreateEventType, useSetEventTypeActive } from '../hooks';

export default function EventTypesPage() {
  const toast = useToast();
  const { data, isLoading, error, refetch } = useEventTypes();
  const create = useCreateEventType();
  const setActive = useSetEventTypeActive();
  const [showNew, setShowNew] = useState(false);
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const openNew = () => {
    setCode('');
    setLabel('');
    setShowNew(true);
  };

  return (
    <PageWrapper size="narrow">
      <PageHeader
        title="Event types"
        subtitle="System types are always available. Add custom types for activities unique to your school."
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Academic', to: '/academic' },
          { label: 'Event types' },
        ]}
        actions={
          <ActionButton
            permission="academic.calendar.manage"
            deniedFallback={null}
            loadingFallback={null}
            variant="primary"
            size="md"
            onClick={openNew}
          >
            <PlusIcon size={16} weight="bold" />
            New type
          </ActionButton>
        }
      />

      {isLoading ? (
        <div role="status" aria-label="Loading event types" className="bg-paper-raised border border-line rounded-md overflow-hidden">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center justify-between gap-4 px-4 py-4 border-t border-line first:border-t-0">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-6 w-10" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Couldn't load event types"
          message={error instanceof Error ? error.message : 'Check your connection and try again.'}
          onRetry={() => { void refetch(); }}
        />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="No event types yet"
          description="Create a custom type to describe school events."
          action={
            <ActionButton
              permission="academic.calendar.manage"
              deniedFallback={null}
              loadingFallback={null}
              variant="primary"
              size="md"
              onClick={openNew}
            >
              New type
            </ActionButton>
          }
        />
      ) : (
        <div className="bg-paper-raised border border-line rounded-md overflow-hidden">
          <ul>
            {data.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line first:border-t-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-small font-medium text-ink">{t.label}</span>
                  <span className="font-mono text-caption text-ink-muted">{t.code}</span>
                  {t.is_system ? <StampBadge tone="draft">system</StampBadge> : <StampBadge tone="success">custom</StampBadge>}
                </div>
                <Can permission="academic.calendar.manage">
                  {t.is_system ? (
                    <span className="text-caption text-ink-muted">locked</span>
                  ) : (
                    <Toggle
                      checked={t.is_active}
                      disabled={setActive.isPending}
                      onCheckedChange={(v: boolean) => {
                        setActive.mutate(
                          { typeId: t.id, isActive: v },
                          {
                            onSuccess: () => {
                              toast.success(v ? 'Reactivated' : 'Deactivated', t.label);
                            },
                            onError: (err) => {
                              toast.error('Could not update event type', err.message);
                            },
                          },
                        );
                      }}
                      aria-label={`Toggle ${t.label}`}
                    />
                  )}
                </Can>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isLoading && !error && data ? (
        <>
          <RuledRule className="mt-6" />
          <p className="text-caption text-ink-muted mt-4">
            {data.length} total · {data.filter((t) => t.is_system).length} system, {data.filter((t) => !t.is_system).length} custom
          </p>
        </>
      ) : null}

      <FormDrawer
        open={showNew}
        onClose={() => {
          setShowNew(false);
        }}
        title="New event type"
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
              form="new-event-type-form"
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
          id="new-event-type-form"
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate(
              { code: code.toLowerCase().replace(/[^a-z0-9_]/g, '_'), label },
              {
                onSuccess: () => {
                  toast.success('Event type created', label);
                  setShowNew(false);
                  setCode('');
                  setLabel('');
                },
                onError: (err) => {
                  toast.error('Could not create', err.message);
                },
              },
            );
          }}
        >
          <Field label="Code" required>
            <Input
              value={code}
              required
              onChange={(e) => {
                setCode(e.target.value);
              }}
              placeholder="parent_workshop"
              className="font-mono"
            />
          </Field>
          <Field label="Label" required>
            <Input
              value={label}
              required
              onChange={(e) => {
                setLabel(e.target.value);
              }}
              placeholder="Parent workshop"
            />
          </Field>
        </form>
      </FormDrawer>
    </PageWrapper>
  );
}