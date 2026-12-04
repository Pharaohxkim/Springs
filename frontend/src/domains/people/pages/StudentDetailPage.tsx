import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowSquareOutIcon,
  ArrowsLeftRightIcon,
  ClockCounterClockwiseIcon,
  FlagIcon,
  PencilIcon,
  PrinterIcon,
  UserCircleIcon,
  UsersThreeIcon,
  WarningIcon,
} from '@phosphor-icons/react';
import {
  Breadcrumbs,
  Button,
  Avatar,
  RuledRule,
  Skeleton,
  EmptyState,
  ErrorState,
} from '@/foundation/design';
import { Can, useCan } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useStudent } from '../hooks';
import { StudentStatusBadge } from '../components/StudentStatusBadge';
import { MedicalAlertBadge } from '../components/MedicalAlertBadge';
import { StreamHistoryTimeline } from '../components/StreamHistoryTimeline';
import { TransferDrawer } from '../components/TransferDrawer';
import { ChangeStatusDrawer } from '../components/ChangeStatusDrawer';
import { GuardiansTab } from '../components/GuardiansTab';
import { SiblingsSection } from '../components/SiblingsSection';
import { StudentAccountSection } from '../components/StudentAccountSection';
import { formatStreamLabel, formatStreamName, GENDER_LABELS } from '../constants';

type Tab = 'overview' | 'guardians' | 'history';

function isTab(value: string | null): value is Tab {
  return value === 'overview' || value === 'guardians' || value === 'history';
}

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading, error, refetch } = useStudent(id);
  const { allowed: canReadMedical } = useCan('people.student.medical.read');
  const { allowed: canReadGuardians } = useCan('people.guardian.read');

  const profileHeaderRef = useRef<HTMLElement | null>(null);
  const [compactHeader, setCompactHeader] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const requestedTab = searchParams.get('section');
  const tab: Tab =
    isTab(requestedTab) && (requestedTab !== 'guardians' || canReadGuardians)
      ? requestedTab
      : 'overview';

  function setTab(nextTab: Tab) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (nextTab === 'overview') next.delete('section');
      else next.set('section', nextTab);
      return next;
    });
  }

  useEffect(() => {
    const header = profileHeaderRef.current;
    if (!header || typeof IntersectionObserver === 'undefined') return;

    setCompactHeader(false);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          setCompactHeader(!entry.isIntersecting);
        }
      },
      {
        root: header.closest('main'),
        rootMargin: '-48px 0px 0px 0px',
        threshold: 0,
      },
    );
    observer.observe(header);

    return () => {
      observer.disconnect();
    };
  }, [data?.id]);

  useKeyboardShortcuts({
    e: () => {
      if (id) nav(`/people/students/${id}/edit`);
    },
    p: () => {
      if (id) window.open(`/people/students/${id}/id-card`, '_blank');
    },
    t: () => {
      if (canReadGuardians) setTab('guardians');
    },
  });

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-48 w-full rounded-md" />
            <Skeleton className="h-64 w-full rounded-md" />
          </div>
          <Skeleton className="h-64 w-full rounded-md" />
        </div>
      </PageWrapper>
    );
  }

  if (error && !data) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load student"
          message={error.message || 'Check your connection and try again.'}
          onRetry={() => {
            void refetch();
          }}
        />
      </PageWrapper>
    );
  }

  if (!data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Student not found"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                nav('/people/students');
              }}
            >
              Back to students
            </Button>
          }
        />
      </PageWrapper>
    );
  }

  const isExited = data.status !== 'active' && data.status !== 'suspended';

  return (
    <PageWrapper>
      <Breadcrumbs
        items={[
          { label: 'People', to: '/people' },
          { label: 'Students', to: '/people/students' },
          { label: data.full_name },
        ]}
        className="mb-3 text-caption"
      />

      <header
        ref={profileHeaderRef}
        className="relative mb-5 overflow-hidden rounded-md border border-line bg-petrol px-5 py-5 text-ink-inverse shadow-elev1 sm:px-6 sm:py-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-16 h-[14rem] w-[14rem] rounded-pill border-[16px] border-brass/20"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <Avatar
            name={data.full_name}
            seed={data.id}
            src={data.photo_url}
            size={96}
            className="shrink-0 rounded-pill ring-4 ring-paper-raised/20"
          />
          <div className="min-w-0 flex-1">
            <p className="text-micro font-medium uppercase tracking-[0.12em] text-ink-inverse/75">
              Student record
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="break-words font-display text-h1 leading-tight text-ink-inverse">
                {data.full_name}
              </h1>
              <StudentStatusBadge status={data.status} onDarkSurface />
              {canReadMedical && data.medical_alert ? (
                <MedicalAlertBadge onDarkSurface />
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-inverse/85">
              <span className="rounded-sm bg-paper-raised/10 px-2 py-1 font-mono text-caption tabular-nums text-ink-inverse">
                {data.admission_number}
              </span>
              {data.current_stream ? (
                <span>
                  {formatStreamLabel(data.current_stream.grade_name, data.current_stream.name)}
                </span>
              ) : isExited ? (
                <span>
                  Exited
                  {data.exited_on ? ` ${new Date(data.exited_on).toLocaleDateString('en-GB')}` : ''}
                </span>
              ) : (
                <span className="text-brass-soft">No stream assigned</span>
              )}
            </div>
          </div>
        </div>
      </header>

      <div
        role="group"
        aria-label="Student actions"
        className="mb-5 flex flex-wrap items-center gap-2 border-b border-line pb-4"
      >
        <Can permission="people.student.update">
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              nav(`/people/students/${data.id}/edit`);
            }}
          >
            <PencilIcon size={16} weight="bold" />
            Edit
          </Button>
        </Can>
        <Button
          variant="secondary"
          size="md"
          onClick={() => {
            window.open(`/people/students/${data.id}/id-card`, '_blank');
          }}
        >
          <PrinterIcon size={16} weight="bold" />
          Print ID
        </Button>
        <Can permission="people.student.transfer_stream">
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              setTransferOpen(true);
            }}
            disabled={isExited}
          >
            <ArrowsLeftRightIcon size={16} weight="bold" />
            Transfer
          </Button>
        </Can>
        <Can permission="people.student.change_status">
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              setStatusOpen(true);
            }}
          >
            <FlagIcon size={16} weight="bold" />
            Change status
          </Button>
        </Can>
      </div>

      <DetailLayout
        hideSidebarOnMobile
        main={
          <>
            <Can permission="people.student.account_link">
              <StudentAccountSection
                studentId={data.id}
                studentEmail={data.email}
                profileId={data.profile_id}
                accountFullName={data.account_full_name}
                accountEmail={data.account_email}
              />
            </Can>
            <div className="sticky top-0 z-20 -mx-4 px-4 pb-2 pt-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
              <div className="overflow-hidden rounded-md border border-line bg-paper-raised/95 shadow-elev1 backdrop-blur-sm">
                <div
                  aria-hidden={!compactHeader}
                  className={`grid transition-[grid-template-rows] duration-base ease-standard motion-reduce:transition-none ${
                    compactHeader ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div
                      className={`flex min-w-0 items-center gap-3 px-3 transition-[opacity,transform,padding] duration-base ease-standard motion-reduce:transition-none ${
                        compactHeader
                          ? 'translate-y-0 border-b border-line py-2.5 opacity-100'
                          : '-translate-y-1 border-b-0 py-0 opacity-0'
                      }`}
                    >
                      <Avatar
                        name={data.full_name}
                        seed={data.id}
                        src={data.photo_url}
                        size={40}
                        className="rounded-pill"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-small font-semibold text-ink">
                          {data.full_name}
                        </h2>
                        <p className="truncate font-mono text-caption tabular-nums text-ink-muted">
                          {data.admission_number}
                          {data.current_stream
                            ? ` · ${formatStreamLabel(data.current_stream.grade_name, data.current_stream.name) ?? data.current_stream.name}`
                            : ''}
                        </p>
                      </div>
                      <StudentStatusBadge status={data.status} />
                    </div>
                  </div>
                </div>
                <div
                  role="tablist"
                  aria-label="Student record sections"
                  className="flex gap-1 overflow-x-auto p-1.5"
                  onKeyDown={(event) => {
                    const buttons = Array.from(
                      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
                    );
                    const currentIndex = buttons.findIndex((button) => button === event.target);
                    if (currentIndex < 0) return;

                    const nextIndex =
                      event.key === 'ArrowRight'
                        ? (currentIndex + 1) % buttons.length
                        : event.key === 'ArrowLeft'
                          ? (currentIndex - 1 + buttons.length) % buttons.length
                          : event.key === 'Home'
                            ? 0
                            : event.key === 'End'
                              ? buttons.length - 1
                              : currentIndex;
                    if (nextIndex === currentIndex) return;

                    event.preventDefault();
                    buttons[nextIndex]?.focus();
                    buttons[nextIndex]?.click();
                  }}
                >
                  {(
                    [
                      { id: 'overview', label: 'Overview', Icon: UserCircleIcon },
                      { id: 'guardians', label: 'Guardians', Icon: UsersThreeIcon },
                      { id: 'history', label: 'History', Icon: ClockCounterClockwiseIcon },
                    ] as const
                  ).map(({ id: tabId, label, Icon }) => {
                    if (tabId === 'guardians' && !canReadGuardians) return null;
                    return (
                      <button
                        key={tabId}
                        type="button"
                        role="tab"
                        id={`student-detail-tab-${tabId}`}
                        aria-controls="student-detail-tabpanel"
                        aria-selected={tab === tabId}
                        tabIndex={tab === tabId ? 0 : -1}
                        onClick={() => {
                          setTab(tabId);
                        }}
                        className={`inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-pill px-3 text-small font-medium transition-colors duration-fast press focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)] sm:flex-none sm:px-4 ${
                          tab === tabId
                            ? 'bg-petrol text-ink-inverse shadow-elev1'
                            : 'text-ink-muted hover:bg-paper-sunk hover:text-ink'
                        }`}
                      >
                        <Icon size={16} weight={tab === tabId ? 'fill' : 'regular'} />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              id="student-detail-tabpanel"
              role="tabpanel"
              aria-labelledby={`student-detail-tab-${tab}`}
              tabIndex={0}
            >
              {tab === 'overview' ? (
                <div className="flex flex-col gap-6 mt-2">
                  <section aria-label="Student snapshot" className="lg:hidden">
                    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded-md border border-line bg-paper-raised p-3">
                        <dt className="text-micro font-medium uppercase tracking-[0.06em] text-ink-muted">
                          Age
                        </dt>
                        <dd className="mt-1 text-small font-semibold tabular-nums text-ink">
                          {data.age} years
                        </dd>
                      </div>
                      <div className="rounded-md border border-line bg-paper-raised p-3">
                        <dt className="text-micro font-medium uppercase tracking-[0.06em] text-ink-muted">
                          Grade
                        </dt>
                        <dd className="mt-1 truncate text-small font-semibold text-ink">
                          {data.current_stream?.grade_name ?? '—'}
                        </dd>
                      </div>
                      <div className="rounded-md border border-line bg-paper-raised p-3">
                        <dt className="text-micro font-medium uppercase tracking-[0.06em] text-ink-muted">
                          Stream
                        </dt>
                        <dd className="mt-1 truncate text-small font-semibold text-ink">
                          {formatStreamName(
                            data.current_stream?.grade_name,
                            data.current_stream?.name,
                          ) ?? '—'}
                        </dd>
                      </div>
                      <div className="rounded-md border border-line bg-paper-raised p-3">
                        <dt className="text-micro font-medium uppercase tracking-[0.06em] text-ink-muted">
                          Status
                        </dt>
                        <dd className="mt-1">
                          <StudentStatusBadge status={data.status} />
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="bg-paper-raised border border-line rounded-md p-5 shadow-elev1">
                    <h2 className="text-h4 font-display text-ink mb-4">Personal</h2>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                      <div>
                        <dt className="text-caption text-ink-muted">Full name</dt>
                        <dd className="text-ink mt-0.5">{data.full_name}</dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Date of birth</dt>
                        <dd className="text-ink mt-0.5 tabular-nums">
                          {new Date(data.date_of_birth).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                          <span className="text-caption text-ink-muted ml-2">({data.age} yrs)</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Gender</dt>
                        <dd className="text-ink mt-0.5">{GENDER_LABELS[data.gender]}</dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Nationality</dt>
                        <dd className="text-ink mt-0.5">{data.nationality ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Religion</dt>
                        <dd className="text-ink mt-0.5">{data.religion ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Enrolled on</dt>
                        <dd className="text-ink mt-0.5 tabular-nums">
                          {new Date(data.enrolled_on).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <SiblingsSection studentId={data.id} />

                  <section className="bg-paper-raised border border-line rounded-md p-5 shadow-elev1">
                    <h2 className="text-h4 font-display text-ink mb-4">Address & contact</h2>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                      <div className="sm:col-span-2">
                        <dt className="text-caption text-ink-muted">Address</dt>
                        <dd className="text-ink mt-0.5">
                          {[
                            data.address.line,
                            data.address.city,
                            data.address.county,
                            data.address.postal_code,
                          ]
                            .filter(Boolean)
                            .join(', ') || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Phone</dt>
                        <dd className="text-ink mt-0.5 tabular-nums">{data.phone ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-caption text-ink-muted">Email</dt>
                        <dd className="text-ink mt-0.5">{data.email ?? '—'}</dd>
                      </div>
                    </dl>
                  </section>

                  {canReadMedical && (data.medical_alert || data.medical_notes_visible) ? (
                    <section className="bg-paper-raised border border-line rounded-md p-5 shadow-elev1">
                      <div className="flex items-center gap-2 mb-3">
                        <h2 className="text-h4 font-display text-ink">Medical</h2>
                        {canReadMedical && data.medical_alert ? (
                          <span className="inline-flex items-center gap-1 text-caption text-state-danger">
                            <WarningIcon size={12} weight="fill" />
                            Alert on file
                          </span>
                        ) : null}
                      </div>
                      {data.medical_notes_visible ? (
                        data.medical_notes ? (
                          <p className="text-small text-ink whitespace-pre-wrap">
                            {data.medical_notes}
                          </p>
                        ) : (
                          <p className="text-small text-ink-muted">No notes on file.</p>
                        )
                      ) : (
                        <p className="text-small text-ink-muted">
                          Notes are hidden — your role doesn&apos;t have{' '}
                          <span className="font-mono">people.student.medical.read</span>. Contact an
                          administrator if you need access.
                        </p>
                      )}
                    </section>
                  ) : null}

                  {data.previous_school ? (
                    <section className="bg-paper-raised border border-line rounded-md p-5 shadow-elev1">
                      <h2 className="text-h4 font-display text-ink mb-3">Transfer-in</h2>
                      <dl className="text-small">
                        <dt className="text-caption text-ink-muted">Previous school</dt>
                        <dd className="text-ink mt-0.5">{data.previous_school}</dd>
                      </dl>
                    </section>
                  ) : null}

                  <DetailSlots entity="student" entityId={data.id} entityData={data} />
                </div>
              ) : tab === 'guardians' ? (
                <div className="mt-4">
                  <GuardiansTab studentId={data.id} />
                </div>
              ) : (
                <div className="mt-4">
                  <StreamHistoryTimeline studentId={data.id} />
                </div>
              )}
            </div>
          </>
        }
        sidebar={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-4">
              <h2 className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick facts
              </h2>
              <dl className="flex flex-col gap-2.5 text-small">
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Status</dt>
                  <dd>
                    <StudentStatusBadge status={data.status} />
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Age</dt>
                  <dd className="tabular-nums text-ink">{data.age}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Grade</dt>
                  <dd className="text-ink">{data.current_stream?.grade_name ?? '—'}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Stream</dt>
                  <dd className="text-ink">
                    {formatStreamName(data.current_stream?.grade_name, data.current_stream?.name) ??
                      '—'}
                  </dd>
                </div>
                {data.exited_on ? (
                  <div className="flex items-center justify-between">
                    <dt className="text-caption text-ink-muted">Exited</dt>
                    <dd className="tabular-nums text-ink">
                      {new Date(data.exited_on).toLocaleDateString('en-GB')}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <h2 className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </h2>
              <ul className="flex flex-col gap-2 text-small">
                {data.current_stream ? (
                  <li>
                    <Link
                      to={`/academic/streams/${data.current_stream.id}`}
                      className="text-petrol hover:underline inline-flex items-center gap-1"
                    >
                      View stream
                      <ArrowSquareOutIcon size={12} weight="bold" />
                    </Link>
                  </li>
                ) : null}
                <li>
                  <Link to="/people/students" className="text-petrol hover:underline">
                    All students
                  </Link>
                </li>
              </ul>
            </section>

            <RuledRule />
            <p className="text-caption text-ink-muted">
              Shortcuts: <kbd className="rounded-sm border border-line px-1 font-mono">e</kbd> edit
              · <kbd className="rounded-sm border border-line px-1 font-mono">p</kbd> print ID ·{' '}
              <kbd className="rounded-sm border border-line px-1 font-mono">t</kbd> guardians
            </p>
          </>
        }
      />

      <TransferDrawer
        open={transferOpen}
        onClose={() => {
          setTransferOpen(false);
        }}
        students={[
          {
            id: data.id,
            name: data.full_name,
            current_stream_id: data.current_stream?.id ?? null,
          },
        ]}
        onDone={() => {
          setTransferOpen(false);
          void refetch();
        }}
      />

      <ChangeStatusDrawer
        open={statusOpen}
        onClose={() => {
          setStatusOpen(false);
        }}
        students={[
          {
            id: data.id,
            name: data.full_name,
            status: data.status,
          },
        ]}
        onDone={() => {
          setStatusOpen(false);
          void refetch();
        }}
      />
    </PageWrapper>
  );
}
