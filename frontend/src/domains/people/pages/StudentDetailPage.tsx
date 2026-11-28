import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowSquareOut,
  Pencil,
  Printer,
  ArrowsLeftRight,
  Flag,
  Warning,
} from '@phosphor-icons/react';
import {
  Breadcrumbs,
  Button,
  Avatar,
  Separator,
  RuledRule,
  Skeleton,
  EmptyState,
  ErrorState,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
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
import { GENDER_LABELS } from '../constants';

type Tab = 'overview' | 'guardians' | 'history';

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { data, isLoading, error, refetch } = useStudent(id);

  const [tab, setTab] = useState<Tab>('overview');
  const [transferOpen, setTransferOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  useKeyboardShortcuts({
    e: () => {
      if (id) nav(`/people/students/${id}/edit`);
    },
    p: () => {
      if (id) window.open(`/people/students/${id}/id-card`, '_blank');
    },
    t: () => setTab('guardians'),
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
            <Button variant="secondary" onClick={() => nav('/people/students')}>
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
      <div className="flex items-start gap-4 mb-6">
        <Avatar name={data.full_name} seed={data.id} src={data.photo_url} size={64} />
        <div className="flex-1 min-w-0">
          <Breadcrumbs
            items={[
              { label: 'People', to: '/people' },
              { label: 'Students', to: '/people/students' },
              { label: data.full_name },
            ]}
            className="mb-1 text-caption md:hidden"
          />
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-h1 font-display text-ink truncate">{data.full_name}</h1>
            <StudentStatusBadge status={data.status} />
            {data.medical_alert ? <MedicalAlertBadge /> : null}
          </div>
          <div className="mt-1 flex items-center gap-2 text-small text-ink-muted flex-wrap">
            <span className="tabular-nums">{data.admission_number}</span>
            {data.current_stream ? (
              <>
                <span aria-hidden>·</span>
                <span>
                  {data.current_stream.grade_name} · {data.current_stream.name}
                </span>
              </>
            ) : isExited ? (
              <>
                <span aria-hidden>·</span>
                <span>
                  Exited {data.exited_on ? new Date(data.exited_on).toLocaleDateString() : ''}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden>·</span>
                <span className="text-state-warn">No stream</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-line">
        <Can permission="people.student.update">
          <Button
            variant="secondary"
            size="md"
            onClick={() => nav(`/people/students/${data.id}/edit`)}
          >
            <Pencil size={16} weight="bold" />
            Edit
          </Button>
        </Can>
        <Button
          variant="secondary"
          size="md"
          onClick={() => window.open(`/people/students/${data.id}/id-card`, '_blank')}
        >
          <Printer size={16} weight="bold" />
          Print ID
        </Button>
        <Can permission="people.student.transfer_stream">
          <Button
            variant="secondary"
            size="md"
            onClick={() => setTransferOpen(true)}
            disabled={isExited}
          >
            <ArrowsLeftRight size={16} weight="bold" />
            Transfer
          </Button>
        </Can>
        <Can permission="people.student.change_status">
          <Button variant="secondary" size="md" onClick={() => setStatusOpen(true)}>
            <Flag size={16} weight="bold" />
            Change status
          </Button>
        </Can>
      </div>

      <DetailLayout
        main={
          <>
            <div
              role="tablist"
              aria-label="Student record sections"
              className="flex items-center gap-1 border-b border-line -mb-2"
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
                  { id: 'overview', label: 'Overview' },
                  { id: 'guardians', label: 'Guardians' },
                  { id: 'history', label: 'History' },
                ] as const
              ).map(({ id: tabId, label }) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  id={`student-detail-tab-${tabId}`}
                  aria-controls="student-detail-tabpanel"
                  aria-selected={tab === tabId}
                  tabIndex={tab === tabId ? 0 : -1}
                  onClick={() => setTab(tabId)}
                  className={`px-4 py-2 text-small font-medium transition-colors duration-fast press ${
                    tab === tabId
                      ? 'text-ink border-b-2 border-petrol -mb-px'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div
              id="student-detail-tabpanel"
              role="tabpanel"
              aria-labelledby={`student-detail-tab-${tab}`}
              tabIndex={0}
            >
              {tab === 'overview' ? (
                <div className="flex flex-col gap-6 mt-2">
                  <section className="bg-paper-raised border border-line rounded-md p-5">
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

                  <section className="bg-paper-raised border border-line rounded-md p-5">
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

                  {data.medical_alert || data.medical_notes_visible ? (
                    <section className="bg-paper-raised border border-line rounded-md p-5">
                      <div className="flex items-center gap-2 mb-3">
                        <h2 className="text-h4 font-display text-ink">Medical</h2>
                        {data.medical_alert ? (
                          <span className="inline-flex items-center gap-1 text-caption text-state-danger">
                            <Warning size={12} weight="fill" />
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
                          Notes are hidden — your role doesn't have{' '}
                          <span className="font-mono">people.student.medical.read</span>. Contact an
                          administrator if you need access.
                        </p>
                      )}
                    </section>
                  ) : null}

                  {data.previous_school ? (
                    <section className="bg-paper-raised border border-line rounded-md p-5">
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
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick facts
              </div>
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
                  <dd className="text-ink">{data.current_stream?.name ?? '—'}</dd>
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

              <Separator className="my-3" />

              <div className="text-caption text-ink-muted">
                <div>Student ID</div>
                <div className="font-mono text-ink truncate mt-0.5">{data.id}</div>
              </div>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                {data.current_stream ? (
                  <li>
                    <Link
                      to={`/academic/streams/${data.current_stream.id}`}
                      className="text-petrol hover:underline inline-flex items-center gap-1"
                    >
                      View stream
                      <ArrowSquareOut size={12} weight="bold" />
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
        onClose={() => setTransferOpen(false)}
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
        onClose={() => setStatusOpen(false)}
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
