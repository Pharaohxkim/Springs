import { useEffect, useState } from 'react';
import { MagnifyingGlassIcon, CheckIcon } from '@phosphor-icons/react';
import { Button, Separator, Avatar, useToast, Skeleton, ErrorState } from '@/foundation/design';
import { ActionButton } from '@/foundation/permissions';
import { FormDrawer, useDebounced } from '@/domains/_shared/ui';
import { useGuardianSearch, useLinkGuardian, useCreateAndLinkGuardian } from '../hooks';
import { GUARDIAN_RELATIONSHIPS, RELATIONSHIP_LABELS } from '../constants';
import type { GuardianRelationship, GuardianSearchResult } from '../types';

type Tab = 'search' | 'create';

export interface LinkGuardianDrawerProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
  canCreate: boolean;
  onLinked: () => void;
}

export function LinkGuardianDrawer({
  open,
  onClose,
  studentId,
  canCreate,
  onLinked,
}: LinkGuardianDrawerProps) {
  const toast = useToast();
  const link = useLinkGuardian();
  const createAndLink = useCreateAndLinkGuardian();

  const [tab, setTab] = useState<Tab>('search');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 250);
  const searchResults = useGuardianSearch(debouncedSearch, tab === 'search');

  const [selectedGuardian, setSelectedGuardian] = useState<GuardianSearchResult | null>(null);

  // New guardian form
  const [fullName, setFullName] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [email, setEmail] = useState('');

  // Common link fields
  const [relationship, setRelationship] = useState<GuardianRelationship>('mother');
  const [isPrimary, setIsPrimary] = useState(false);
  const [isEmergency, setIsEmergency] = useState(true);
  const [canPickup, setCanPickup] = useState(true);
  const [hasCustody, setHasCustody] = useState(true);

  useEffect(() => {
    if (!canCreate) setTab('search');
  }, [canCreate]);

  useEffect(() => {
    if (!canCreate) setTab('search');
  }, [canCreate]);

  useEffect(() => {
    if (!open) {
      setTab('search');
      setSearch('');
      setSelectedGuardian(null);
      setFullName('');
      setPrimaryPhone('');
      setEmail('');
      setRelationship('mother');
      setIsPrimary(false);
      setIsEmergency(true);
      setCanPickup(true);
      setHasCustody(true);
    }
  }, [open]);

  const resetAndClose = () => {
    onClose();
  };

  const submitLink = async () => {
    if (!selectedGuardian) return;
    try {
      await link.mutateAsync({
        studentId,
        guardianId: selectedGuardian.id,
        relationship,
        isPrimary,
        isEmergency,
        canPickup,
        hasCustody,
      });
      toast.success('Guardian linked', selectedGuardian.full_name);
      onLinked();
    } catch (err) {
      toast.error(
        'Link failed',
        err instanceof Error ? err.message : 'The guardian could not be linked.',
      );
    }
  };

  const submitCreate = async () => {
    if (!canCreate) {
      toast.error('Permission required', 'You cannot create guardians.');
      return;
    }

    if (!fullName.trim() || !primaryPhone.trim()) {
      toast.error('Missing fields', 'Name and phone are required.');
      return;
    }
    try {
      await createAndLink.mutateAsync({
        student_id: studentId,
        guardian: {
          full_name: fullName.trim(),
          primary_phone: primaryPhone.trim(),
          email: email.trim() || null,
          relationship_default: relationship,
        },
        relationship,
        is_primary: isPrimary,
        is_emergency: isEmergency,
        can_pickup: canPickup,
        has_custody: hasCustody,
      });
      toast.success('Guardian created & linked', fullName.trim());
      onLinked();
    } catch (err) {
      toast.error(
        'Create failed',
        err instanceof Error ? err.message : 'The guardian could not be created and linked.',
      );
    }
  };

  const footer = (
    <>
      <Button variant="secondary" size="md" onClick={resetAndClose}>
        Cancel
      </Button>
      {tab === 'search' ? (
        <ActionButton
          permission="people.guardian.link"
          variant="primary"
          size="md"
          disabled={!selectedGuardian}
          loading={link.isPending}
          onClick={() => {
            void submitLink();
          }}
        >
          Link guardian
        </ActionButton>
      ) : canCreate ? (
        <ActionButton
          permission="people.guardian.link"
          variant="primary"
          size="md"
          loading={createAndLink.isPending}
          onClick={() => {
            void submitCreate();
          }}
        >
          Create & link
        </ActionButton>
      ) : null}
    </>
  );

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Link guardian"
      description="Search for an existing guardian or add a new one."
      footer={footer}
      size="lg"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-1 border-b border-line -mb-1">
          <button
            type="button"
            onClick={() => {
              setTab('search');
              setSelectedGuardian(null);
            }}
            className={`px-3 py-2 text-small font-medium transition-colors duration-fast press ${
              tab === 'search'
                ? 'text-ink border-b-2 border-petrol -mb-px'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Search existing
          </button>
          {canCreate ? (
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setSelectedGuardian(null);
              }}
              className={`px-3 py-2 text-small font-medium transition-colors duration-fast press ${
                tab === 'create'
                  ? 'text-ink border-b-2 border-petrol -mb-px'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Create new
            </button>
          ) : null}
        </div>

        {tab === 'search' ? (
          <>
            <div className="relative">
              <MagnifyingGlassIcon
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
              <input
                type="text"
                placeholder="Search by name or phone…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                }}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised pl-9 pr-3 text-small text-ink"
              />
            </div>

            {debouncedSearch.length < 2 ? (
              <p className="text-caption text-ink-muted">Type at least 2 characters to search.</p>
            ) : searchResults.isLoading ? (
              <div className="flex flex-col gap-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-md" />
                ))}
              </div>
            ) : searchResults.isError ? (
              <ErrorState
                title="Couldn't search guardians"
                message={
                  searchResults.error instanceof Error
                    ? searchResults.error.message
                    : 'Check your connection and try again.'
                }
                onRetry={() => {
                  void searchResults.refetch();
                }}
              />
            ) : (searchResults.data ?? []).length === 0 ? (
              <p className="text-caption text-ink-muted">
                No guardians match &quot;{debouncedSearch}&quot;. Try &apos;Create new&apos;
                instead.
              </p>
            ) : (
              <ul className="flex flex-col gap-1 max-h-64 overflow-y-auto">
                {(searchResults.data ?? []).map((g) => {
                  const selected = selectedGuardian?.id === g.id;
                  return (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGuardian(g);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors duration-fast press ${
                          selected
                            ? 'bg-petrol/10 border border-petrol/40'
                            : 'border border-line hover:bg-paper-sunk'
                        }`}
                      >
                        <Avatar name={g.full_name} seed={g.id} size={32} />
                        <div className="flex-1 min-w-0">
                          <div className="text-small font-medium text-ink truncate">
                            {g.full_name}
                          </div>
                          <div className="text-caption text-ink-muted truncate tabular-nums">
                            {g.primary_phone}
                            {g.email ? ` · ${g.email}` : ''}
                          </div>
                        </div>
                        {g.linked_students_count > 0 ? (
                          <span className="text-caption text-ink-muted shrink-0">
                            {g.linked_students_count} student
                            {g.linked_students_count === 1 ? '' : 's'}
                          </span>
                        ) : null}
                        {selected ? (
                          <CheckIcon size={16} weight="bold" className="text-petrol shrink-0" />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : canCreate ? (
          <>
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Full name
              </label>
              <input
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                }}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Primary phone
              </label>
              <input
                value={primaryPhone}
                onChange={(e) => {
                  setPrimaryPhone(e.target.value);
                }}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>
            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Email (optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
                className="h-10 w-full rounded-md border border-line-input bg-paper-raised px-3 text-small text-ink"
              />
            </div>
          </>
        ) : null}

        {(tab === 'search' && selectedGuardian) || (tab === 'create' && canCreate) ? (
          <>
            <Separator />

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-1.5">
                Relationship to student
              </label>
              <div className="flex flex-wrap gap-1.5">
                {GUARDIAN_RELATIONSHIPS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRelationship(r);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-small transition-colors duration-fast press ${
                      relationship === r
                        ? 'border-petrol bg-petrol/10 text-ink font-medium'
                        : 'border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    {RELATIONSHIP_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium block mb-2">
                Link flags
              </label>
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-small text-ink">
                  <input
                    type="checkbox"
                    checked={isPrimary}
                    onChange={(e) => {
                      setIsPrimary(e.target.checked);
                    }}
                  />
                  Primary contact (replaces current primary)
                </label>
                <label className="flex items-center gap-2 text-small text-ink">
                  <input
                    type="checkbox"
                    checked={hasCustody}
                    onChange={(e) => {
                      setHasCustody(e.target.checked);
                    }}
                  />
                  Has legal custody
                </label>
                <label className="flex items-center gap-2 text-small text-ink">
                  <input
                    type="checkbox"
                    checked={canPickup}
                    onChange={(e) => {
                      setCanPickup(e.target.checked);
                    }}
                  />
                  Authorized to pick up the student
                </label>
                <label className="flex items-center gap-2 text-small text-ink">
                  <input
                    type="checkbox"
                    checked={isEmergency}
                    onChange={(e) => {
                      setIsEmergency(e.target.checked);
                    }}
                  />
                  Emergency contact
                </label>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </FormDrawer>
  );
}
