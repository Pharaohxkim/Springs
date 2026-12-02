import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Pencil, ArrowSquareOut, SignOut, ArrowClockwise } from '@phosphor-icons/react';
import {
  Button,
  Avatar,
  Separator,
  Skeleton,
  EmptyState,
  RuledRule,
  useToast,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout, useKeyboardShortcuts } from '@/domains/_shared/ui';
import { useStaff, useReactivateStaff } from '../hooks';
import { StaffStatusBadge } from '../components/StaffStatusBadge';
import { DeactivateStaffDrawer } from '../components/DeactivateStaffDrawer';
import { EMPLOYMENT_TYPE_LABELS, GENDER_LABELS } from '../constants';

export default function StaffDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const { data, isLoading, refetch } = useStaff(id);
  const reactivate = useReactivateStaff();
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  useKeyboardShortcuts({
    e: () => {
      if (id) nav(`/people/staff/${id}/edit`);
    },
  });

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }
  if (!data) {
    return (
      <PageWrapper>
        <EmptyState
          title="Staff record not found"
          action={
            <Button variant="secondary" onClick={() => nav('/people/staff')}>
              Back to staff
            </Button>
          }
        />
      </PageWrapper>
    );
  }

  const tenure = (() => {
    const start = new Date(data.date_hired);
    const end = data.date_exited ? new Date(data.date_exited) : new Date();
    const years = (end.getTime() - start.getTime()) / (365.25 * 24 * 3600 * 1000);
    return years.toFixed(1);
  })();

  return (
    <PageWrapper>
      <div className="flex items-start gap-4 mb-6">
        <Avatar name={data.full_name} seed={data.id} size={72} />
        <div className="flex-1 min-w-0">
          <div className="text-caption text-ink-muted mb-1">
            <Link to="/people" className="hover:text-ink transition-colors duration-fast">
              People
            </Link>
            <span className="mx-1.5">/</span>
            <Link to="/people/staff" className="hover:text-ink transition-colors duration-fast">
              Staff
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-ink">{data.full_name}</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-h1 font-display text-ink truncate">{data.full_name}</h1>
            <StaffStatusBadge isActive={data.is_active} />
          </div>
          <div className="mt-1 flex items-center gap-2 text-small text-ink-muted flex-wrap">
            <span>{data.position}</span>
            {data.department ? (
              <>
                <span aria-hidden>·</span>
                <span>{data.department}</span>
              </>
            ) : null}
            <span aria-hidden>·</span>
            <span className="font-mono tabular-nums">{data.employee_number ?? '—'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-line">
        <Can permission="people.staff.update">
          <Button
            variant="secondary"
            size="md"
            onClick={() => nav(`/people/staff/${data.id}/edit`)}
          >
            <Pencil size={16} weight="bold" />
            Edit
          </Button>
        </Can>
        {data.is_active ? (
          <Can permission="people.staff.deactivate">
            <Button variant="destructive-ghost" size="md" onClick={() => setDeactivateOpen(true)}>
              <SignOut size={16} weight="bold" />
              Deactivate
            </Button>
          </Can>
        ) : (
          <Can permission="people.staff.deactivate">
            <Button
              variant="secondary"
              size="md"
              onClick={() =>
                reactivate.mutate(data.id, {
                  onSuccess: () => {
                    toast.success('Staff reactivated', data.full_name);
                    toast.info(
                      'Reassign roles',
                      'Roles were not restored. Go to Identity to re-grant.',
                    );
                    void refetch();
                  },
                  onError: (err) => toast.error('Reactivation failed', (err as Error).message),
                })
              }
            >
              <ArrowClockwise size={16} weight="bold" />
              Reactivate
            </Button>
          </Can>
        )}
        {data.profile_id ? (
          <Can permission="identity.user.read">
            <Link to={`/identity/users/${data.profile_id}`}>
              <Button variant="ghost" size="md">
                View user account
                <ArrowSquareOut size={16} weight="bold" />
              </Button>
            </Link>
          </Can>
        ) : null}
      </div>

      <DetailLayout
        main={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-5">
              <h2 className="text-h4 font-display text-ink mb-4">Employment</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                <div>
                  <dt className="text-caption text-ink-muted">Position</dt>
                  <dd className="text-ink mt-0.5">{data.position}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">Department</dt>
                  <dd className="text-ink mt-0.5">{data.department ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">Employment type</dt>
                  <dd className="text-ink mt-0.5">
                    {EMPLOYMENT_TYPE_LABELS[data.employment_type]}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-muted">Date hired</dt>
                  <dd className="text-ink mt-0.5 tabular-nums">
                    {new Date(data.date_hired).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                    <span className="text-caption text-ink-muted ml-2">({tenure} yrs)</span>
                  </dd>
                </div>
                {data.date_exited ? (
                  <>
                    <div>
                      <dt className="text-caption text-ink-muted">Date exited</dt>
                      <dd className="text-ink mt-0.5 tabular-nums">
                        {new Date(data.date_exited).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-caption text-ink-muted">Exit reason</dt>
                      <dd className="text-ink mt-0.5 whitespace-pre-wrap">
                        {data.exit_reason ?? '—'}
                      </dd>
                    </div>
                  </>
                ) : null}
              </dl>
            </section>

            <Can permission="identity.role.read">
              {data.active_roles.length > 0 ? (
                <section className="bg-paper-raised border border-line rounded-md p-5">
                  <h2 className="text-h4 font-display text-ink mb-4">
                    Active roles
                    <span className="ml-2 text-caption font-sans font-normal text-ink-muted">
                      ({data.active_roles.length})
                    </span>
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {data.active_roles.map((r) => (
                      <li
                        key={r.role_code}
                        className="flex items-center justify-between gap-3 rounded-md border border-line bg-paper p-3"
                      >
                        <div className="min-w-0">
                          <span className="text-small font-medium text-ink">{r.role_name}</span>
                          <span className="ml-2 font-mono text-caption text-ink-muted">
                            {r.role_code}
                          </span>
                        </div>
                        {r.sub_role ? (
                          <span className="text-caption text-ink-muted capitalize">
                            {r.sub_role}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  {data.profile_id ? (
                    <Can permission="identity.user.read">
                      <Link
                        to={`/identity/users/${data.profile_id}`}
                        className="mt-3 inline-flex text-caption text-petrol hover:underline items-center gap-1"
                      >
                        Manage roles in Identity
                        <ArrowSquareOut size={11} weight="bold" />
                      </Link>
                    </Can>
                  ) : null}
                </section>
              ) : (
                <section className="bg-paper-raised border border-line rounded-md p-5">
                  <h2 className="text-h4 font-display text-ink mb-3">Active roles</h2>
                  <p className="text-small text-ink-muted">
                    No active roles. Assign roles from the user's Identity page.
                  </p>
                </section>
              )}
            </Can>

            {data.profile_id ? (
              <>
                <section className="bg-paper-raised border border-line rounded-md p-5">
                  <h2 className="text-h4 font-display text-ink mb-4">Statutory & identification</h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                    <div>
                      <dt className="text-caption text-ink-muted">TSC number</dt>
                      <dd className="text-ink mt-0.5 font-mono">{data.tsc_number ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-muted">National ID</dt>
                      <dd className="text-ink mt-0.5 font-mono">{data.national_id ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-muted">KRA PIN</dt>
                      <dd className="text-ink mt-0.5 font-mono">{data.kra_pin ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-muted">NSSF number</dt>
                      <dd className="text-ink mt-0.5 font-mono">{data.nssf_number ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-muted">NHIF number</dt>
                      <dd className="text-ink mt-0.5 font-mono">{data.nhif_number ?? '—'}</dd>
                    </div>
                  </dl>
                </section>

                <section className="bg-paper-raised border border-line rounded-md p-5">
                  <h2 className="text-h4 font-display text-ink mb-4">Personal & contact</h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                    {data.date_of_birth ? (
                      <div>
                        <dt className="text-caption text-ink-muted">Date of birth</dt>
                        <dd className="text-ink mt-0.5 tabular-nums">
                          {new Date(data.date_of_birth).toLocaleDateString('en-GB')}
                        </dd>
                      </div>
                    ) : null}
                    {data.gender ? (
                      <div>
                        <dt className="text-caption text-ink-muted">Gender</dt>
                        <dd className="text-ink mt-0.5">{GENDER_LABELS[data.gender]}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-caption text-ink-muted">Phone</dt>
                      <dd className="text-ink mt-0.5 tabular-nums">{data.phone ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-muted">Email</dt>
                      <dd className="text-ink mt-0.5">{data.email ?? '—'}</dd>
                    </div>
                    {data.emergency_contact_name ? (
                      <div className="sm:col-span-2">
                        <dt className="text-caption text-ink-muted">Emergency contact</dt>
                        <dd className="text-ink mt-0.5">
                          {data.emergency_contact_name}
                          {data.emergency_contact_phone ? ` · ${data.emergency_contact_phone}` : ''}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </section>

                {data.qualifications ? (
                  <section className="bg-paper-raised border border-line rounded-md p-5">
                    <h2 className="text-h4 font-display text-ink mb-3">Qualifications</h2>
                    <p className="text-small text-ink whitespace-pre-wrap">{data.qualifications}</p>
                  </section>
                ) : null}

                {data.notes ? (
                  <section className="bg-paper-raised border border-line rounded-md p-5">
                    <h2 className="text-h4 font-display text-ink mb-3">Notes</h2>
                    <p className="text-small text-ink whitespace-pre-wrap">{data.notes}</p>
                  </section>
                ) : null}
              </>
            ) : null}

            <DetailSlots entity="staff" entityId={data.id} entityData={data} />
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
                    <StaffStatusBadge isActive={data.is_active} />
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Tenure</dt>
                  <dd className="tabular-nums text-ink">{tenure} yrs</dd>
                </div>
                <Can permission="identity.role.read">
                  <div className="flex items-center justify-between">
                    <dt className="text-caption text-ink-muted">Active roles</dt>
                    <dd className="tabular-nums text-ink">{data.active_roles.length}</dd>
                  </div>
                </Can>
              </dl>
              <Separator className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Employee #</div>
                <div className="font-mono text-ink truncate mt-0.5">
                  {data.employee_number ?? '—'}
                </div>
              </div>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                {data.profile_id ? (
                  <Can permission="identity.user.read">
                    <li>
                      <Link
                        to={`/identity/users/${data.profile_id}`}
                        className="text-petrol hover:underline inline-flex items-center gap-1"
                      >
                        User account
                        <ArrowSquareOut size={12} weight="bold" />
                      </Link>
                    </li>
                  </Can>
                ) : null}
                <li>
                  <Link to="/people/staff" className="text-petrol hover:underline">
                    All staff
                  </Link>
                </li>
              </ul>
            </section>

            <RuledRule />
            <p className="text-caption text-ink-muted">
              Shortcuts: <kbd className="rounded-sm border border-line px-1 font-mono">e</kbd> edit
            </p>
          </>
        }
      />

      <DeactivateStaffDrawer
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        staff={data}
        onDone={() => {
          setDeactivateOpen(false);
          void refetch();
        }}
      />
    </PageWrapper>
  );
}
