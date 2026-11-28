import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, EnvelopeSimple, Phone, MapPin, ArrowSquareOut } from '@phosphor-icons/react';
import {
  Breadcrumbs,
  Button,
  Avatar,
  Separator,
  Skeleton,
  EmptyState,
  RuledRule,
  ErrorState,
} from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { DetailSlots } from '@/foundation/slots';
import { PageWrapper, DetailLayout } from '@/domains/_shared/ui';
import { useGuardian } from '../hooks';
import { GuardianLinkedStudentCard } from '../components/GuardianLinkedStudentCard';

export default function GuardianDetailPage() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { data, isLoading, error, refetch } = useGuardian(id);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </PageWrapper>
    );
  }

  if (error && !data) {
    return (
      <PageWrapper>
        <ErrorState
          title="Couldn't load guardian"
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
          title="Guardian not found"
          action={
            <Button variant="secondary" onClick={() => nav('/people/guardians')}>
              Back to guardians
            </Button>
          }
        />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="flex items-start gap-4 mb-6">
        <Avatar name={data.full_name} seed={data.id} size={64} />
        <div className="flex-1 min-w-0">
          <Breadcrumbs
            items={[
              { label: 'People', to: '/people' },
              { label: 'Guardians', to: '/people/guardians' },
              { label: data.full_name },
            ]}
            className="mb-1 text-caption md:hidden"
          />
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-h1 font-display text-ink truncate">{data.full_name}</h1>
          </div>
          {data.relationship_default ? (
            <div className="mt-1 text-small text-ink-muted capitalize">
              {data.relationship_default}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-line">
        <Can permission="people.guardian.update">
          <Button
            variant="secondary"
            size="md"
            onClick={() => nav(`/people/guardians/${data.id}/edit`)}
          >
            <Pencil size={16} weight="bold" />
            Edit
          </Button>
        </Can>
      </div>

      <DetailLayout
        main={
          <>
            <section className="bg-paper-raised border border-line rounded-md p-5">
              <h2 className="text-h4 font-display text-ink mb-4">
                Linked students
                <span className="ml-2 text-caption font-sans font-normal text-ink-muted">
                  ({data.linked_students.length})
                </span>
              </h2>
              {data.linked_students.length === 0 ? (
                <p className="text-small text-ink-muted">
                  No students linked yet. Use "Link guardian" on any student's detail page.
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {data.linked_students.map((s) => (
                    <li key={s.link_id}>
                      <GuardianLinkedStudentCard student={s} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-5">
              <h2 className="text-h4 font-display text-ink mb-4">Contact</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                <div>
                  <dt className="text-caption text-ink-muted">Primary phone</dt>
                  <dd className="text-ink mt-0.5 tabular-nums flex items-center gap-1.5">
                    <Phone size={12} weight="bold" className="text-ink-muted" />
                    {data.primary_phone}
                  </dd>
                </div>
                {data.secondary_phone ? (
                  <div>
                    <dt className="text-caption text-ink-muted">Secondary phone</dt>
                    <dd className="text-ink mt-0.5 tabular-nums flex items-center gap-1.5">
                      <Phone size={12} weight="bold" className="text-ink-muted" />
                      {data.secondary_phone}
                    </dd>
                  </div>
                ) : null}
                {data.email ? (
                  <div className="sm:col-span-2">
                    <dt className="text-caption text-ink-muted">Email</dt>
                    <dd className="text-ink mt-0.5 flex items-center gap-1.5">
                      <EnvelopeSimple size={12} weight="bold" className="text-ink-muted" />
                      {data.email}
                    </dd>
                  </div>
                ) : null}
                <div className="sm:col-span-2">
                  <dt className="text-caption text-ink-muted">Address</dt>
                  <dd className="text-ink mt-0.5 flex items-start gap-1.5">
                    <MapPin size={12} weight="bold" className="text-ink-muted mt-1 shrink-0" />
                    <span>
                      {[data.address.line, data.address.city, data.address.county]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </span>
                  </dd>
                </div>
              </dl>
            </section>

            {data.occupation || data.employer || data.national_id ? (
              <section className="bg-paper-raised border border-line rounded-md p-5">
                <h2 className="text-h4 font-display text-ink mb-4">Background</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6 text-small">
                  {data.occupation ? (
                    <div>
                      <dt className="text-caption text-ink-muted">Occupation</dt>
                      <dd className="text-ink mt-0.5">{data.occupation}</dd>
                    </div>
                  ) : null}
                  {data.employer ? (
                    <div>
                      <dt className="text-caption text-ink-muted">Employer</dt>
                      <dd className="text-ink mt-0.5">{data.employer}</dd>
                    </div>
                  ) : null}
                  {data.national_id ? (
                    <div>
                      <dt className="text-caption text-ink-muted">National ID</dt>
                      <dd className="text-ink mt-0.5 font-mono">{data.national_id}</dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            ) : null}

            {data.notes ? (
              <section className="bg-paper-raised border border-line rounded-md p-5">
                <h2 className="text-h4 font-display text-ink mb-3">Notes</h2>
                <p className="text-small text-ink whitespace-pre-wrap">{data.notes}</p>
              </section>
            ) : null}

            <DetailSlots entity="guardian" entityId={data.id} entityData={data} />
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
                  <dt className="text-caption text-ink-muted">Linked students</dt>
                  <dd className="text-ink tabular-nums">{data.linked_students.length}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-caption text-ink-muted">Default relationship</dt>
                  <dd className="text-ink capitalize">{data.relationship_default ?? '—'}</dd>
                </div>
              </dl>
              <Separator className="my-3" />
              <div className="text-caption text-ink-muted">
                <div>Guardian ID</div>
                <div className="font-mono text-ink truncate mt-0.5">{data.id}</div>
              </div>
            </section>

            <section className="bg-paper-raised border border-line rounded-md p-4">
              <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium mb-3">
                Quick links
              </div>
              <ul className="flex flex-col gap-2 text-small">
                <li>
                  <Link
                    to="/people/guardians"
                    className="text-petrol hover:underline inline-flex items-center gap-1"
                  >
                    All guardians
                    <ArrowSquareOut size={12} weight="bold" />
                  </Link>
                </li>
                {data.linked_students.slice(0, 3).map((s) => (
                  <li key={s.link_id}>
                    <Link
                      to={`/people/students/${s.student_id}`}
                      className="text-petrol hover:underline inline-flex items-center gap-1 truncate max-w-full"
                    >
                      {s.full_name}
                      <ArrowSquareOut size={12} weight="bold" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <RuledRule />
          </>
        }
      />
    </PageWrapper>
  );
}
